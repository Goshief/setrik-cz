-- Bod 10: automatický matching offer -> canonical product.
-- Priorita: existující store_product mapování -> strukturovaný/fuzzy match -> review/no-match.

create or replace function public.match_token_jaccard(a text, b text)
returns numeric language sql immutable set search_path=public as $$
with aa as (select distinct x token from unnest(regexp_split_to_array(coalesce(a,''),'\s+')) x where x<>''),
     bb as (select distinct x token from unnest(regexp_split_to_array(coalesce(b,''),'\s+')) x where x<>''),
     i as (select count(*)::numeric n from aa join bb using(token)),
     u as (select count(*)::numeric n from (select token from aa union select token from bb) z)
select case when u.n=0 then 0 else i.n/u.n end from i,u;
$$;

create table if not exists public.product_match_decisions (
  offer_id bigint primary key references public.offers_raw(id) on delete cascade,
  product_id uuid references public.products(id) on delete set null,
  store_product_id uuid references public.store_products(id) on delete set null,
  method text not null,
  score numeric not null default 0 check(score between 0 and 1),
  margin numeric check(margin is null or margin between -1 and 1),
  status text not null check(status in ('accepted','review','no_match','rejected')),
  reasons jsonb not null default '[]'::jsonb check(jsonb_typeof(reasons)='array'),
  candidates jsonb not null default '[]'::jsonb check(jsonb_typeof(candidates)='array'),
  matcher_version text not null default '20260904-v1',
  decided_at timestamptz not null default now(),
  applied_at timestamptz
);
create index if not exists product_match_decisions_status_idx on public.product_match_decisions(status,score desc);
create index if not exists product_match_decisions_product_idx on public.product_match_decisions(product_id);
create unique index if not exists confidence_review_queue_product_matching_open_uq
  on public.confidence_review_queue(entity_type,entity_id,feature)
  where status='open' and feature='product_matching';

create or replace function public.evaluate_offer_product_match(p_offer_id bigint,p_apply boolean default true)
returns public.product_match_decisions
language plpgsql security invoker set search_path=public as $$
declare
  o public.offers_raw%rowtype;
  op public.offer_normalization_profiles%rowtype;
  r record;
  second_score numeric:=0;
  candidate_json jsonb:='[]'::jsonb;
  decision_status text;
  decision_reasons jsonb;
  new_sp uuid;
  existing_product uuid;
  outrow public.product_match_decisions%rowtype;
begin
  select * into o from public.offers_raw where id=p_offer_id;
  if not found then raise exception 'offer % not found',p_offer_id; end if;

  if o.store_product_id is not null then
    select product_id into existing_product from public.store_products where id=o.store_product_id;
    insert into public.product_match_decisions(offer_id,product_id,store_product_id,method,score,margin,status,reasons,candidates,matcher_version,decided_at,applied_at)
    values(o.id,existing_product,o.store_product_id,'existing_store_product',1,1,'accepted','["existing_store_product_mapping"]','[]','20260904-v1',now(),now())
    on conflict(offer_id) do update set product_id=excluded.product_id,store_product_id=excluded.store_product_id,method=excluded.method,score=1,margin=1,status='accepted',reasons=excluded.reasons,candidates='[]',matcher_version=excluded.matcher_version,decided_at=now(),applied_at=now()
    returning * into outrow;
    return outrow;
  end if;

  select * into op from public.offer_normalization_profiles where offers_raw_id=o.id;
  if not found then
    perform public.refresh_offer_normalization_profile(o.id);
    select * into op from public.offer_normalization_profiles where offers_raw_id=o.id;
  end if;

  with scored as (
    select p.id product_id,pn.name_key,pn.issues,
      public.match_token_jaccard(op.name_key,pn.name_key) name_sim,
      (op.brand_key is not null and pn.brand_key=op.brand_key) brand_exact,
      (op.quantity_value is not null and pn.quantity_value is not null and op.quantity_unit=pn.quantity_unit
       and abs(op.quantity_value-pn.quantity_value)<=greatest(0.01,op.quantity_value*0.02)) qty_exact,
      greatest(0,least(1,
        0.55*public.match_token_jaccard(op.name_key,pn.name_key)
        +case when op.brand_key is not null and pn.brand_key=op.brand_key then 0.15 else 0 end
        +case when op.category_key is not null and pn.category_key=op.category_key then 0.10 else 0 end
        +case when op.subcategory_key is not null and pn.subcategory_key=op.subcategory_key then 0.10 else 0 end
        +case when op.quantity_value is not null and pn.quantity_value is not null and op.quantity_unit=pn.quantity_unit and abs(op.quantity_value-pn.quantity_value)<=greatest(0.01,op.quantity_value*0.02) then 0.10 else 0 end
        -case when op.brand_key is not null and pn.brand_key is not null and pn.brand_key<>op.brand_key then 0.15 else 0 end
        -case when op.quantity_value is not null and pn.quantity_value is not null and op.quantity_unit=pn.quantity_unit and abs(op.quantity_value-pn.quantity_value)>greatest(0.01,op.quantity_value*0.10) then 0.20 else 0 end
        -case when pn.issues ? 'comparison_group_category_mismatch' then 0.15 else 0 end
      )) score
    from public.products p join public.product_normalization_profiles pn on pn.product_id=p.id where p.is_active=true
  ), ranked as (select *,row_number() over(order by score desc,name_sim desc,product_id) rn from scored)
  select * into r from ranked where rn=1;

  with scored as (
    select p.id product_id,public.match_token_jaccard(op.name_key,pn.name_key) name_sim,
      greatest(0,least(1,0.55*public.match_token_jaccard(op.name_key,pn.name_key)
        +case when op.brand_key is not null and pn.brand_key=op.brand_key then 0.15 else 0 end
        +case when op.category_key is not null and pn.category_key=op.category_key then 0.10 else 0 end
        +case when op.subcategory_key is not null and pn.subcategory_key=op.subcategory_key then 0.10 else 0 end
        +case when op.quantity_value is not null and pn.quantity_value is not null and op.quantity_unit=pn.quantity_unit and abs(op.quantity_value-pn.quantity_value)<=greatest(0.01,op.quantity_value*0.02) then 0.10 else 0 end
        -case when op.brand_key is not null and pn.brand_key is not null and pn.brand_key<>op.brand_key then 0.15 else 0 end
        -case when op.quantity_value is not null and pn.quantity_value is not null and op.quantity_unit=pn.quantity_unit and abs(op.quantity_value-pn.quantity_value)>greatest(0.01,op.quantity_value*0.10) then 0.20 else 0 end
        -case when pn.issues ? 'comparison_group_category_mismatch' then 0.15 else 0 end)) score
    from public.products p join public.product_normalization_profiles pn on pn.product_id=p.id where p.is_active=true
  ), ranked as (select *,row_number() over(order by score desc,name_sim desc,product_id) rn from scored)
  select coalesce(max(score) filter(where rn=2),0),
         coalesce(jsonb_agg(jsonb_build_object('product_id',product_id,'score',round(score,4),'name_similarity',round(name_sim,4)) order by rn) filter(where rn<=3),'[]'::jsonb)
  into second_score,candidate_json from ranked;

  if r.score>=0.92 and (r.score-second_score)>=0.12 and r.name_sim>=0.85
     and not(r.issues ? 'comparison_group_category_mismatch')
     and (r.qty_exact or (r.name_sim=1 and r.brand_exact)) then
    decision_status:='accepted'; decision_reasons:='["high_confidence","clear_margin"]';
  elsif r.score>=0.45 then
    decision_status:='review'; decision_reasons:='["ambiguous_or_incomplete_match"]';
  else
    decision_status:='no_match'; decision_reasons:='["insufficient_match_evidence"]';
  end if;

  if decision_status='accepted' and p_apply then
    select id into new_sp from public.store_products where store_id=o.store_id and product_id=r.product_id and is_active=true order by last_seen_at desc limit 1;
    if new_sp is null then
      insert into public.store_products(product_id,store_id,store_product_key,external_name,normalized_external_name,source_image_url,metadata,is_active,first_seen_at,last_seen_at)
      values(r.product_id,o.store_id,o.store_id||':matched-product:'||r.product_id::text,coalesce(o.extracted_name,op.name_key),op.name_key,o.image_url,jsonb_build_object('created_by','product_matcher','matcher_version','20260904-v1','source_offer_id',o.id),true,now(),now())
      on conflict(store_product_key) do update set last_seen_at=now() returning id into new_sp;
    end if;
    update public.offers_raw set store_product_id=new_sp where id=o.id and store_product_id is null;
  end if;

  insert into public.product_match_decisions(offer_id,product_id,store_product_id,method,score,margin,status,reasons,candidates,matcher_version,decided_at,applied_at)
  values(o.id,r.product_id,new_sp,'structured_fuzzy',r.score,r.score-second_score,decision_status,decision_reasons,candidate_json,'20260904-v1',now(),case when decision_status='accepted' and p_apply then now() end)
  on conflict(offer_id) do update set product_id=excluded.product_id,store_product_id=excluded.store_product_id,method=excluded.method,score=excluded.score,margin=excluded.margin,status=excluded.status,reasons=excluded.reasons,candidates=excluded.candidates,matcher_version=excluded.matcher_version,decided_at=now(),applied_at=excluded.applied_at
  returning * into outrow;

  if decision_status in ('review','no_match') and o.store_id in ('albert','billa','globus','kaufland','lidl','penny','tesco') then
    insert into public.confidence_review_queue(entity_type,entity_id,feature,risk,retailer_id,reason,status,created_at)
    values('offer',o.id::text,'product_matching',case when decision_status='no_match' then 'high' else 'medium' end,o.store_id,case when decision_status='no_match' then 'Matcher nenašel dostatečně spolehlivý canonical produkt.' else 'Matcher našel kandidáta, ale jistota nebo odstup od druhého kandidáta není dostatečný.' end,'open',now())
    on conflict(entity_type,entity_id,feature) where status='open' and feature='product_matching'
    do update set risk=excluded.risk,reason=excluded.reason,retailer_id=excluded.retailer_id;
  elsif decision_status='accepted' then
    update public.confidence_review_queue set status='approved',resolved_at=now(),resolution_note='Auto-matched by 20260904-v1' where entity_type='offer' and entity_id=o.id::text and feature='product_matching' and status='open';
  end if;
  return outrow;
end;
$$;

create or replace function public.trg_evaluate_offer_product_match()
returns trigger language plpgsql set search_path=public as $$ begin perform public.evaluate_offer_product_match(new.offers_raw_id,true); return new; end $$;
drop trigger if exists offer_normalization_profiles_match on public.offer_normalization_profiles;
create trigger offer_normalization_profiles_match after insert or update of name_key,brand_key,category_key,subcategory_key,quantity_value,quantity_unit,confidence,issues on public.offer_normalization_profiles for each row execute function public.trg_evaluate_offer_product_match();

do $$ declare x record; begin for x in select id from public.offers_raw order by id loop perform public.evaluate_offer_product_match(x.id,true); end loop; end $$;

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
