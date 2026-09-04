-- Bod 10: automatický matching offer -> canonical product.
-- Hierarchie: existující store_product mapování -> strukturovaný/fuzzy match -> review/no-match.

create or replace function public.match_token_jaccard(a text, b text)
returns numeric
language sql
immutable
set search_path = public
as $$
  with aa as (
    select distinct x token from unnest(regexp_split_to_array(coalesce(a,''), '\s+')) x where x <> ''
  ), bb as (
    select distinct x token from unnest(regexp_split_to_array(coalesce(b,''), '\s+')) x where x <> ''
  ), i as (
    select count(*)::numeric n from aa join bb using (token)
  ), u as (
    select count(*)::numeric n from (select token from aa union select token from bb) z
  )
  select case when u.n = 0 then 0 else i.n / u.n end from i,u;
$$;

create table if not exists public.product_match_decisions (
  offer_id bigint primary key references public.offers_raw(id) on delete cascade,
  product_id uuid references public.products(id) on delete set null,
  store_product_id uuid references public.store_products(id) on delete set null,
  method text not null,
  score numeric not null default 0,
  margin numeric,
  status text not null,
  reasons jsonb not null default '[]'::jsonb,
  candidates jsonb not null default '[]'::jsonb,
  matcher_version text not null default '20260904-v1',
  decided_at timestamptz not null default now(),
  applied_at timestamptz,
  constraint product_match_decisions_score_chk check (score between 0 and 1),
  constraint product_match_decisions_margin_chk check (margin is null or margin between -1 and 1),
  constraint product_match_decisions_status_chk check (status in ('accepted','review','no_match','rejected')),
  constraint product_match_decisions_reasons_array_chk check (jsonb_typeof(reasons)='array'),
  constraint product_match_decisions_candidates_array_chk check (jsonb_typeof(candidates)='array')
);

create index if not exists product_match_decisions_status_idx on public.product_match_decisions(status, score desc);
create index if not exists product_match_decisions_product_idx on public.product_match_decisions(product_id);

create unique index if not exists confidence_review_queue_product_matching_open_uq
on public.confidence_review_queue(entity_type, entity_id, feature)
where status='open' and feature='product_matching';

create or replace function public.evaluate_offer_product_match(p_offer_id bigint, p_apply boolean default true)
returns public.product_match_decisions
language plpgsql
security invoker
set search_path = public
as $$
declare
  o public.offers_raw%rowtype;
  op public.offer_normalization_profiles%rowtype;
  existing_product uuid;
  best_product uuid;
  best_score numeric := 0;
  second_score numeric := 0;
  best_name_sim numeric := 0;
  best_brand_exact boolean := false;
  best_qty_exact boolean := false;
  best_issues jsonb := '[]'::jsonb;
  candidate_json jsonb := '[]'::jsonb;
  decision_status text;
  decision_method text;
  decision_reasons jsonb := '[]'::jsonb;
  new_sp uuid;
  result_row public.product_match_decisions%rowtype;
begin
  select * into o from public.offers_raw where id=p_offer_id;
  if not found then raise exception 'offer % not found', p_offer_id; end if;

  -- Nejvyšší priorita: už známé retailer-specific mapování.
  if o.store_product_id is not null then
    select product_id into existing_product from public.store_products where id=o.store_product_id;
    insert into public.product_match_decisions(offer_id,product_id,store_product_id,method,score,margin,status,reasons,candidates,matcher_version,decided_at,applied_at)
    values(o.id,existing_product,o.store_product_id,'existing_store_product',1,1,'accepted','["existing_store_product_mapping"]'::jsonb,'[]'::jsonb,'20260904-v1',now(),now())
    on conflict(offer_id) do update set product_id=excluded.product_id,store_product_id=excluded.store_product_id,method=excluded.method,score=excluded.score,margin=excluded.margin,status=excluded.status,reasons=excluded.reasons,candidates=excluded.candidates,matcher_version=excluded.matcher_version,decided_at=now(),applied_at=now()
    returning * into result_row;
    return result_row;
  end if;

  select * into op from public.offer_normalization_profiles where offers_raw_id=o.id;
  if not found then
    perform public.refresh_offer_normalization_profile(o.id);
    select * into op from public.offer_normalization_profiles where offers_raw_id=o.id;
  end if;

  with scored as (
    select p.id product_id,
           public.match_token_jaccard(op.name_key,pn.name_key) name_sim,
           (op.brand_key is not null and pn.brand_key is not null and op.brand_key=pn.brand_key) brand_exact,
           (op.quantity_value is not null and pn.quantity_value is not null and op.quantity_unit=pn.quantity_unit
             and abs(op.quantity_value-pn.quantity_value) <= greatest(0.01,op.quantity_value*0.02)) qty_exact,
           pn.issues,
           greatest(0,least(1,
             0.55*public.match_token_jaccard(op.name_key,pn.name_key)
             + case when op.brand_key is not null and pn.brand_key=op.brand_key then 0.15 else 0 end
             + case when op.category_key is not null and pn.category_key=op.category_key then 0.10 else 0 end
             + case when op.subcategory_key is not null and pn.subcategory_key=op.subcategory_key then 0.10 else 0 end
             + case when op.quantity_value is not null and pn.quantity_value is not null and op.quantity_unit=pn.quantity_unit
                       and abs(op.quantity_value-pn.quantity_value) <= greatest(0.01,op.quantity_value*0.02) then 0.10 else 0 end
             - case when op.brand_key is not null and pn.brand_key is not null and pn.brand_key<>op.brand_key then 0.15 else 0 end
             - case when op.quantity_value is not null and pn.quantity_value is not null and op.quantity_unit=pn.quantity_unit
                       and abs(op.quantity_value-pn.quantity_value) > greatest(0.01,op.quantity_value*0.10) then 0.20 else 0 end
             - case when pn.issues ? 'comparison_group_category_mismatch' then 0.15 else 0 end
           )) score
    from public.products p
    join public.product_normalization_profiles pn on pn.product_id=p.id
    where p.is_active=true
  ), ranked as (
    select *, row_number() over(order by score desc,name_sim desc,product_id) rn from scored
  )
  select
    max(product_id) filter(where rn=1),
    coalesce(max(score) filter(where rn=1),0),
    coalesce(max(score) filter(where rn=2),0),
    coalesce(max(name_sim) filter(where rn=1),0),
    coalesce(bool_or(brand_exact) filter(where rn=1),false),
    coalesce(bool_or(qty_exact) filter(where rn=1),false),
    coalesce(max(issues) filter(where rn=1),'[]'::jsonb),
    coalesce(jsonb_agg(jsonb_build_object('product_id',product_id,'score',round(score,4),'name_similarity',round(name_sim,4)) order by rn) filter(where rn<=3),'[]'::jsonb)
  into best_product,best_score,second_score,best_name_sim,best_brand_exact,best_qty_exact,best_issues,candidate_json
  from ranked;

  if best_score >= 0.92
     and (best_score-second_score) >= 0.12
     and best_name_sim >= 0.85
     and not (best_issues ? 'comparison_group_category_mismatch')
     and (best_qty_exact or (best_name_sim=1 and best_brand_exact)) then
    decision_status := 'accepted';
    decision_method := 'structured_fuzzy';
    decision_reasons := jsonb_build_array('high_confidence','clear_margin');
  elsif best_score >= 0.45 then
    decision_status := 'review';
    decision_method := 'structured_fuzzy';
    decision_reasons := jsonb_build_array('ambiguous_or_incomplete_match');
  else
    decision_status := 'no_match';
    decision_method := 'structured_fuzzy';
    decision_reasons := jsonb_build_array('insufficient_match_evidence');
  end if;

  if decision_status='accepted' and p_apply then
    select id into new_sp from public.store_products
    where store_id=o.store_id and product_id=best_product and is_active=true
    order by last_seen_at desc limit 1;

    if new_sp is null then
      insert into public.store_products(product_id,store_id,store_product_key,external_name,normalized_external_name,source_image_url,metadata,is_active,first_seen_at,last_seen_at)
      values(best_product,o.store_id,o.store_id||':matched-product:'||best_product::text,
             coalesce(o.extracted_name,op.name_key),op.name_key,o.image_url,
             jsonb_build_object('created_by','product_matcher','matcher_version','20260904-v1','source_offer_id',o.id),true,now(),now())
      on conflict(store_product_key) do update set last_seen_at=now()
      returning id into new_sp;
    end if;
    update public.offers_raw set store_product_id=new_sp where id=o.id and store_product_id is null;
  end if;

  insert into public.product_match_decisions(offer_id,product_id,store_product_id,method,score,margin,status,reasons,candidates,matcher_version,decided_at,applied_at)
  values(o.id,best_product,new_sp,decision_method,best_score,best_score-second_score,decision_status,decision_reasons,candidate_json,'20260904-v1',now(),case when decision_status='accepted' and p_apply then now() end)
  on conflict(offer_id) do update set product_id=excluded.product_id,store_product_id=excluded.store_product_id,method=excluded.method,score=excluded.score,margin=excluded.margin,status=excluded.status,reasons=excluded.reasons,candidates=excluded.candidates,matcher_version=excluded.matcher_version,decided_at=now(),applied_at=excluded.applied_at
  returning * into result_row;

  if decision_status in ('review','no_match')
     and o.store_id in ('albert','billa','globus','kaufland','lidl','penny','tesco') then
    insert into public.confidence_review_queue(entity_type,entity_id,feature,risk,retailer_id,reason,status,created_at)
    values('offer',o.id::text,'product_matching',case when decision_status='no_match' then 'high' else 'medium' end,o.store_id,
           case when decision_status='no_match' then 'Matcher nenašel dostatečně spolehlivý canonical produkt.' else 'Matcher našel kandidáta, ale jistota nebo odstup od druhého kandidáta není dostatečný.' end,
           'open',now())
    on conflict(entity_type,entity_id,feature) where status='open' and feature='product_matching' do update set risk=excluded.risk,reason=excluded.reason,retailer_id=excluded.retailer_id;
  elsif decision_status='accepted' then
    update public.confidence_review_queue set status='approved',resolved_at=now(),resolution_note='Auto-matched by 20260904-v1'
    where entity_type='offer' and entity_id=o.id::text and feature='product_matching' and status='open';
  end if;

  return result_row;
end;
$$;

create or replace function public.trg_evaluate_offer_product_match()
returns trigger
language plpgsql
set search_path=public
as $$
begin
  perform public.evaluate_offer_product_match(new.offers_raw_id,true);
  return new;
end;
$$;

drop trigger if exists offer_normalization_profiles_match on public.offer_normalization_profiles;
create trigger offer_normalization_profiles_match
after insert or update of name_key,brand_key,category_key,subcategory_key,quantity_value,quantity_unit,confidence,issues
on public.offer_normalization_profiles
for each row execute function public.trg_evaluate_offer_product_match();

-- Backfill rozhodnutí pro existující nabídky.
do $$ declare r record; begin
  for r in select id from public.offers_raw order by id loop
    perform public.evaluate_offer_product_match(r.id,true);
  end loop;
end $$;

alter table public.product_match_decisions enable row level security;
drop policy if exists product_match_decisions_service_all on public.product_match_decisions;
create policy product_match_decisions_service_all on public.product_match_decisions for all to service_role using(true) with check(true);
grant all on public.product_match_decisions to service_role;
revoke all on public.product_match_decisions from anon,authenticated;
revoke all on function public.match_token_jaccard(text,text) from public,anon,authenticated;
revoke all on function public.evaluate_offer_product_match(bigint,boolean) from public,anon,authenticated;
revoke all on function public.trg_evaluate_offer_product_match() from public,anon,authenticated;
grant execute on function public.match_token_jaccard(text,text) to service_role;
grant execute on function public.evaluate_offer_product_match(bigint,boolean) to service_role;
grant execute on function public.trg_evaluate_offer_product_match() to service_role;
