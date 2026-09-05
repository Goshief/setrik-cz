-- Task 7: production matching engine v2.
-- Priority: existing explicit mapping -> GTIN/EAN -> retailer external id -> learned exact rule -> structured similarity.
-- Uncertain cases stay in review; no guessing is applied.

alter table public.offers_raw
  add column if not exists ean text,
  add column if not exists source_external_id text;

create or replace function public.normalize_gtin(p_value text)
returns text
language sql
immutable
set search_path=public
as $$
  select nullif(regexp_replace(coalesce(p_value,''), '[^0-9]', '', 'g'), '');
$$;

create or replace function public.is_valid_gtin(p_value text)
returns boolean
language plpgsql
immutable
set search_path=public
as $$
declare
  g text:=public.normalize_gtin(p_value);
  body_len integer;
  i integer;
  total integer:=0;
  check_digit integer;
begin
  if g is null or length(g) not in (8,12,13,14) then
    return false;
  end if;
  body_len:=length(g)-1;
  check_digit:=substring(g from length(g) for 1)::integer;
  for i in 1..body_len loop
    total:=total + substring(g from i for 1)::integer
      * case when mod(body_len-i,2)=0 then 3 else 1 end;
  end loop;
  return mod(10-mod(total,10),10)=check_digit;
end;
$$;

create index if not exists offers_raw_ean_idx
  on public.offers_raw(public.normalize_gtin(ean))
  where ean is not null;
create index if not exists offers_raw_store_external_id_idx
  on public.offers_raw(store_id,source_external_id)
  where nullif(btrim(source_external_id),'') is not null;
create index if not exists store_products_ean_idx
  on public.store_products(public.normalize_gtin(ean))
  where ean is not null;
create unique index if not exists store_products_store_external_id_uq
  on public.store_products(store_id,source_external_id)
  where false;
-- The preceding no-op compatibility index is intentionally replaced below if an old schema lacks source_external_id.
drop index if exists public.store_products_store_external_id_uq;
create unique index if not exists store_products_store_external_id_uq
  on public.store_products(store_id,external_id)
  where nullif(btrim(external_id),'') is not null;
create unique index if not exists products_valid_gtin_uq
  on public.products(public.normalize_gtin(ean))
  where public.is_valid_gtin(ean);

-- Preserve an explicit same-store assignment. The legacy BEFORE trigger otherwise overwrites a reviewed/matcher assignment
-- with the family-key fallback.
create or replace function public.assign_offer_store_product_id()
returns trigger
language plpgsql
set search_path=public
as $$
declare
  matched_store_product_id uuid;
  explicit_ok boolean:=false;
begin
  if tg_op='UPDATE'
     and new.store_product_id is distinct from old.store_product_id
     and new.store_product_id is not null then
    select exists(
      select 1 from public.store_products sp
      where sp.id=new.store_product_id
        and sp.store_id=new.store_id
        and sp.is_active=true
    ) into explicit_ok;
    if not explicit_ok then
      raise exception 'store_product % is not an active product of store %',new.store_product_id,new.store_id;
    end if;
    return new;
  end if;

  if tg_op='INSERT' and new.store_product_id is not null then
    select exists(
      select 1 from public.store_products sp
      where sp.id=new.store_product_id
        and sp.store_id=new.store_id
        and sp.is_active=true
    ) into explicit_ok;
    if explicit_ok then return new; end if;
  end if;

  matched_store_product_id:=null;
  if coalesce(btrim(new.store_id),'')<>''
     and coalesce(btrim(new.product_family_key),'')<>'' then
    select sp.id into matched_store_product_id
    from public.store_products sp
    where sp.store_product_key=new.store_id||':'||new.product_family_key
      and sp.is_active=true
    limit 1;
  end if;
  new.store_product_id:=matched_store_product_id;
  return new;
end;
$$;

create table if not exists public.product_match_learning_rules (
  id uuid primary key default gen_random_uuid(),
  rule_type text not null check(rule_type in ('ean','retailer_external_id','normalized_signature')),
  store_id text,
  rule_key text not null,
  product_id uuid not null references public.products(id) on delete cascade,
  source_offer_id bigint references public.offers_raw(id) on delete set null,
  source_method text not null default 'human_review',
  reviewer text,
  status text not null default 'active' check(status in ('active','conflicted','disabled')),
  use_count bigint not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  last_used_at timestamptz
);
create unique index if not exists product_match_learning_rules_identity_uq
  on public.product_match_learning_rules(rule_type,coalesce(store_id,''),rule_key);
create index if not exists product_match_learning_rules_product_idx
  on public.product_match_learning_rules(product_id,status);
alter table public.product_match_learning_rules enable row level security;
drop policy if exists product_match_learning_rules_service_all on public.product_match_learning_rules;
create policy product_match_learning_rules_service_all on public.product_match_learning_rules
  for all to service_role using(true) with check(true);
grant all on public.product_match_learning_rules to service_role;
revoke all on public.product_match_learning_rules from anon,authenticated;

create or replace function public.product_match_signature(p_offer_id bigint)
returns text
language sql
stable
set search_path=public
as $$
  select nullif(concat_ws('|',
    nullif(op.name_key,''),
    coalesce(nullif(op.brand_key,''),'~'),
    coalesce(op.quantity_value::text,'~'),
    coalesce(nullif(op.quantity_unit,''),'~'),
    coalesce(nullif(o.multipack_count::text,''),'1')
  ),'')
  from public.offers_raw o
  left join public.offer_normalization_profiles op on op.offers_raw_id=o.id
  where o.id=p_offer_id;
$$;

create or replace function public.learn_product_match_rules(
  p_offer_id bigint,
  p_product_id uuid,
  p_reviewer text default null
)
returns integer
language plpgsql
security invoker
set search_path=public
as $$
declare
  o public.offers_raw%rowtype;
  sig text;
  g text;
  learned integer:=0;
begin
  select * into o from public.offers_raw where id=p_offer_id;
  if not found then raise exception 'offer % not found',p_offer_id; end if;
  if not exists(select 1 from public.products where id=p_product_id and is_active=true) then
    raise exception 'active product % not found',p_product_id;
  end if;

  sig:=public.product_match_signature(p_offer_id);
  g:=public.normalize_gtin(o.ean);

  if public.is_valid_gtin(g) then
    insert into public.product_match_learning_rules as r(rule_type,store_id,rule_key,product_id,source_offer_id,reviewer)
    values('ean',null,g,p_product_id,p_offer_id,nullif(btrim(p_reviewer),''))
    on conflict(rule_type,coalesce(store_id,''),rule_key) do update set
      status=case when r.product_id=excluded.product_id then 'active' else 'conflicted' end,
      updated_at=now(),reviewer=excluded.reviewer,source_offer_id=excluded.source_offer_id;
    learned:=learned+1;
  end if;

  if nullif(btrim(o.source_external_id),'') is not null then
    insert into public.product_match_learning_rules as r(rule_type,store_id,rule_key,product_id,source_offer_id,reviewer)
    values('retailer_external_id',o.store_id,btrim(o.source_external_id),p_product_id,p_offer_id,nullif(btrim(p_reviewer),''))
    on conflict(rule_type,coalesce(store_id,''),rule_key) do update set
      status=case when r.product_id=excluded.product_id then 'active' else 'conflicted' end,
      updated_at=now(),reviewer=excluded.reviewer,source_offer_id=excluded.source_offer_id;
    learned:=learned+1;
  end if;

  if sig is not null then
    insert into public.product_match_learning_rules as r(rule_type,store_id,rule_key,product_id,source_offer_id,reviewer)
    values('normalized_signature',o.store_id,sig,p_product_id,p_offer_id,nullif(btrim(p_reviewer),''))
    on conflict(rule_type,coalesce(store_id,''),rule_key) do update set
      status=case when r.product_id=excluded.product_id then 'active' else 'conflicted' end,
      updated_at=now(),reviewer=excluded.reviewer,source_offer_id=excluded.source_offer_id;
    learned:=learned+1;
  end if;
  return learned;
end;
$$;

create or replace function public.trg_learn_product_match_rules()
returns trigger
language plpgsql
set search_path=public
as $$
begin
  if new.method='human_review' and new.status='accepted' and new.product_id is not null
     and (tg_op='INSERT' or old.method is distinct from new.method or old.status is distinct from new.status or old.product_id is distinct from new.product_id) then
    perform public.learn_product_match_rules(new.offer_id,new.product_id,null);
  end if;
  return new;
end;
$$;
drop trigger if exists product_match_decisions_learn on public.product_match_decisions;
create trigger product_match_decisions_learn
  after insert or update of method,status,product_id on public.product_match_decisions
  for each row execute function public.trg_learn_product_match_rules();

create or replace function public.apply_product_match_identity(
  p_offer_id bigint,
  p_product_id uuid,
  p_method text
)
returns uuid
language plpgsql
security invoker
set search_path=public
as $$
declare
  o public.offers_raw%rowtype;
  sp_id uuid;
  sp_key text;
  g text;
begin
  select * into o from public.offers_raw where id=p_offer_id for update;
  if not found then raise exception 'offer % not found',p_offer_id; end if;
  if not exists(select 1 from public.products where id=p_product_id and is_active=true) then
    raise exception 'active product % not found',p_product_id;
  end if;
  g:=case when public.is_valid_gtin(o.ean) then public.normalize_gtin(o.ean) else null end;

  select sp.id into sp_id
  from public.store_products sp
  where sp.store_id=o.store_id and sp.product_id=p_product_id and sp.is_active=true
  order by
    (g is not null and public.normalize_gtin(sp.ean)=g) desc,
    (nullif(btrim(o.source_external_id),'') is not null and sp.external_id=btrim(o.source_external_id)) desc,
    sp.last_seen_at desc
  limit 1;

  if sp_id is null then
    sp_key:=o.store_id||':matched:'||p_product_id::text||':'||coalesce(nullif(btrim(o.source_external_id),''),g,p_offer_id::text);
    insert into public.store_products(
      product_id,store_id,store_product_key,external_id,external_name,normalized_external_name,brand,ean,
      external_url,source_image_url,metadata,is_active,first_seen_at,last_seen_at
    ) values(
      p_product_id,o.store_id,sp_key,nullif(btrim(o.source_external_id),''),o.extracted_name,
      coalesce(nullif(o.normalized_name_canonical,''),nullif(o.normalized_name,''),lower(o.extracted_name)),
      o.brand,g,o.source_url,o.image_url,
      jsonb_build_object('created_by','product_matcher','matcher_version','20260905-v2','source_offer_id',o.id,'method',p_method),
      true,now(),now()
    )
    on conflict(store_product_key) do update set last_seen_at=now(),is_active=true
    returning id into sp_id;
  else
    update public.store_products sp set
      external_id=case when sp.external_id is null and nullif(btrim(o.source_external_id),'') is not null then btrim(o.source_external_id) else sp.external_id end,
      ean=case when sp.ean is null and g is not null then g else sp.ean end,
      last_seen_at=now()
    where sp.id=sp_id;
  end if;

  update public.offers_raw set store_product_id=sp_id where id=p_offer_id;
  return sp_id;
end;
$$;

create or replace function public.evaluate_offer_product_match(p_offer_id bigint,p_apply boolean default true)
returns public.product_match_decisions
language plpgsql
security invoker
set search_path=public
as $$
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
  identity_product uuid;
  identity_count integer:=0;
  identity_method text;
  identity_score numeric;
  sig text;
  g text;
  rule_id uuid;
  outrow public.product_match_decisions%rowtype;
begin
  select * into o from public.offers_raw where id=p_offer_id;
  if not found then raise exception 'offer % not found',p_offer_id; end if;

  if o.store_product_id is not null then
    select sp.product_id into existing_product
    from public.store_products sp
    join public.products p on p.id=sp.product_id and p.is_active=true
    where sp.id=o.store_product_id and sp.store_id=o.store_id and sp.is_active=true;
    if existing_product is not null then
      insert into public.product_match_decisions(offer_id,product_id,store_product_id,method,score,margin,status,reasons,candidates,matcher_version,decided_at,applied_at)
      values(o.id,existing_product,o.store_product_id,'existing_store_product',1,1,'accepted','["existing_store_product_mapping"]','[]','20260905-v2',now(),now())
      on conflict(offer_id) do update set product_id=excluded.product_id,store_product_id=excluded.store_product_id,method=excluded.method,score=1,margin=1,status='accepted',reasons=excluded.reasons,candidates='[]',matcher_version=excluded.matcher_version,decided_at=now(),applied_at=now()
      returning * into outrow;
      return outrow;
    end if;
  end if;

  g:=case when public.is_valid_gtin(o.ean) then public.normalize_gtin(o.ean) else null end;
  if g is not null then
    select count(distinct x.product_id),min(x.product_id) into identity_count,identity_product
    from (
      select p.id product_id from public.products p where p.is_active=true and public.normalize_gtin(p.ean)=g
      union
      select sp.product_id from public.store_products sp join public.products p on p.id=sp.product_id and p.is_active=true
      where sp.is_active=true and public.normalize_gtin(sp.ean)=g
    ) x;
    if identity_count=1 then identity_method:='ean'; identity_score:=1; end if;
  end if;

  if identity_product is null and nullif(btrim(o.source_external_id),'') is not null then
    select count(distinct sp.product_id),min(sp.product_id) into identity_count,identity_product
    from public.store_products sp join public.products p on p.id=sp.product_id and p.is_active=true
    where sp.store_id=o.store_id and sp.external_id=btrim(o.source_external_id) and sp.is_active=true;
    if identity_count=1 then identity_method:='retailer_external_id'; identity_score:=0.995; end if;
  end if;

  if identity_product is null then
    sig:=public.product_match_signature(o.id);
    select lr.id,lr.product_id into rule_id,identity_product
    from public.product_match_learning_rules lr
    join public.products p on p.id=lr.product_id and p.is_active=true
    where lr.status='active' and (
      (g is not null and lr.rule_type='ean' and lr.store_id is null and lr.rule_key=g)
      or (nullif(btrim(o.source_external_id),'') is not null and lr.rule_type='retailer_external_id' and lr.store_id=o.store_id and lr.rule_key=btrim(o.source_external_id))
      or (sig is not null and lr.rule_type='normalized_signature' and lr.store_id=o.store_id and lr.rule_key=sig)
    )
    order by case lr.rule_type when 'ean' then 1 when 'retailer_external_id' then 2 else 3 end
    limit 1;
    if identity_product is not null then
      identity_method:='learned_rule'; identity_score:=0.98;
      update public.product_match_learning_rules set use_count=use_count+1,last_used_at=now(),updated_at=now() where id=rule_id;
    end if;
  end if;

  if identity_product is not null then
    if p_apply then new_sp:=public.apply_product_match_identity(o.id,identity_product,identity_method); end if;
    insert into public.product_match_decisions(offer_id,product_id,store_product_id,method,score,margin,status,reasons,candidates,matcher_version,decided_at,applied_at)
    values(o.id,identity_product,new_sp,identity_method,identity_score,1,'accepted',jsonb_build_array(identity_method||'_exact'),'[]','20260905-v2',now(),case when p_apply then now() end)
    on conflict(offer_id) do update set product_id=excluded.product_id,store_product_id=excluded.store_product_id,method=excluded.method,score=excluded.score,margin=excluded.margin,status='accepted',reasons=excluded.reasons,candidates='[]',matcher_version=excluded.matcher_version,decided_at=now(),applied_at=excluded.applied_at
    returning * into outrow;
    if p_apply then
      update public.confidence_review_queue set status='approved',resolved_at=now(),resolution_note='Auto-matched by 20260905-v2 ('||identity_method||')'
      where entity_type='offer' and entity_id=o.id::text and feature='product_matching' and status='open';
    end if;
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
      (coalesce(o.multipack_count,1)=coalesce(p.pack_count,1)) pack_exact,
      greatest(0,least(1,
        0.50*public.match_token_jaccard(op.name_key,pn.name_key)
        +case when op.brand_key is not null and pn.brand_key=op.brand_key then 0.15 else 0 end
        +case when op.quantity_value is not null and pn.quantity_value is not null and op.quantity_unit=pn.quantity_unit and abs(op.quantity_value-pn.quantity_value)<=greatest(0.01,op.quantity_value*0.02) then 0.15 else 0 end
        +case when coalesce(o.multipack_count,1)=coalesce(p.pack_count,1) then 0.10 else 0 end
        +case when op.category_key is not null and pn.category_key=op.category_key then 0.05 else 0 end
        +case when op.subcategory_key is not null and pn.subcategory_key=op.subcategory_key then 0.05 else 0 end
        -case when op.brand_key is not null and pn.brand_key is not null and pn.brand_key<>op.brand_key then 0.20 else 0 end
        -case when op.quantity_value is not null and pn.quantity_value is not null and op.quantity_unit=pn.quantity_unit and abs(op.quantity_value-pn.quantity_value)>greatest(0.01,op.quantity_value*0.10) then 0.25 else 0 end
        -case when coalesce(o.multipack_count,1)<>coalesce(p.pack_count,1) then 0.15 else 0 end
        -case when pn.issues ? 'comparison_group_category_mismatch' then 0.15 else 0 end
      )) score
    from public.products p join public.product_normalization_profiles pn on pn.product_id=p.id where p.is_active=true
  ), ranked as (select *,row_number() over(order by score desc,name_sim desc,product_id) rn from scored)
  select * into r from ranked where rn=1;

  with scored as (
    select p.id product_id,public.match_token_jaccard(op.name_key,pn.name_key) name_sim,
      greatest(0,least(1,
        0.50*public.match_token_jaccard(op.name_key,pn.name_key)
        +case when op.brand_key is not null and pn.brand_key=op.brand_key then 0.15 else 0 end
        +case when op.quantity_value is not null and pn.quantity_value is not null and op.quantity_unit=pn.quantity_unit and abs(op.quantity_value-pn.quantity_value)<=greatest(0.01,op.quantity_value*0.02) then 0.15 else 0 end
        +case when coalesce(o.multipack_count,1)=coalesce(p.pack_count,1) then 0.10 else 0 end
        +case when op.category_key is not null and pn.category_key=op.category_key then 0.05 else 0 end
        +case when op.subcategory_key is not null and pn.subcategory_key=op.subcategory_key then 0.05 else 0 end
        -case when op.brand_key is not null and pn.brand_key is not null and pn.brand_key<>op.brand_key then 0.20 else 0 end
        -case when op.quantity_value is not null and pn.quantity_value is not null and op.quantity_unit=pn.quantity_unit and abs(op.quantity_value-pn.quantity_value)>greatest(0.01,op.quantity_value*0.10) then 0.25 else 0 end
        -case when coalesce(o.multipack_count,1)<>coalesce(p.pack_count,1) then 0.15 else 0 end
        -case when pn.issues ? 'comparison_group_category_mismatch' then 0.15 else 0 end
      )) score
    from public.products p join public.product_normalization_profiles pn on pn.product_id=p.id where p.is_active=true
  ), ranked as (select *,row_number() over(order by score desc,name_sim desc,product_id) rn from scored)
  select coalesce(max(score) filter(where rn=2),0),
         coalesce(jsonb_agg(jsonb_build_object('product_id',product_id,'score',round(score,4),'name_similarity',round(name_sim,4)) order by rn) filter(where rn<=3),'[]'::jsonb)
  into second_score,candidate_json from ranked;

  if r.score>=0.92 and (r.score-second_score)>=0.12 and r.name_sim>=0.85
     and not(r.issues ? 'comparison_group_category_mismatch')
     and r.pack_exact and (r.qty_exact or (r.name_sim=1 and r.brand_exact)) then
    decision_status:='accepted'; decision_reasons:='["high_confidence","clear_margin","pack_compatible"]';
  elsif r.score>=0.45 then
    decision_status:='review'; decision_reasons:='["ambiguous_or_incomplete_match"]';
  else
    decision_status:='no_match'; decision_reasons:='["insufficient_match_evidence"]';
  end if;

  if decision_status='accepted' and p_apply then
    new_sp:=public.apply_product_match_identity(o.id,r.product_id,'structured_fuzzy');
  end if;

  insert into public.product_match_decisions(offer_id,product_id,store_product_id,method,score,margin,status,reasons,candidates,matcher_version,decided_at,applied_at)
  values(o.id,r.product_id,new_sp,'structured_fuzzy',r.score,r.score-second_score,decision_status,decision_reasons,candidate_json,'20260905-v2',now(),case when decision_status='accepted' and p_apply then now() end)
  on conflict(offer_id) do update set product_id=excluded.product_id,store_product_id=excluded.store_product_id,method=excluded.method,score=excluded.score,margin=excluded.margin,status=excluded.status,reasons=excluded.reasons,candidates=excluded.candidates,matcher_version=excluded.matcher_version,decided_at=now(),applied_at=excluded.applied_at
  returning * into outrow;

  if decision_status in ('review','no_match') and o.store_id in ('albert','billa','globus','kaufland','lidl','penny','tesco','makro','dm','rossmann','coop','terno') then
    insert into public.confidence_review_queue(entity_type,entity_id,feature,risk,retailer_id,reason,status,created_at)
    values('offer',o.id::text,'product_matching',case when decision_status='no_match' then 'high' else 'medium' end,o.store_id,case when decision_status='no_match' then 'Matcher nenašel dostatečně spolehlivý canonical produkt.' else 'Matcher našel kandidáta, ale jistota nebo odstup od druhého kandidáta není dostatečný.' end,'open',now())
    on conflict(entity_type,entity_id,feature) where status='open' and feature='product_matching'
    do update set risk=excluded.risk,reason=excluded.reason,retailer_id=excluded.retailer_id;
  elsif decision_status='accepted' and p_apply then
    update public.confidence_review_queue set status='approved',resolved_at=now(),resolution_note='Auto-matched by 20260905-v2'
    where entity_type='offer' and entity_id=o.id::text and feature='product_matching' and status='open';
  end if;
  return outrow;
end;
$$;

-- Importers can safely upsert stable source identities before evaluation.
create or replace function public.set_offer_source_identity(
  p_offer_id bigint,
  p_ean text default null,
  p_source_external_id text default null
)
returns public.product_match_decisions
language plpgsql
security invoker
set search_path=public
as $$
declare
  g text;
begin
  g:=public.normalize_gtin(p_ean);
  if g is not null and not public.is_valid_gtin(g) then
    raise exception 'invalid GTIN/EAN: %',p_ean;
  end if;
  update public.offers_raw set
    ean=g,
    source_external_id=nullif(btrim(p_source_external_id),'')
  where id=p_offer_id;
  if not found then raise exception 'offer % not found',p_offer_id; end if;
  return public.evaluate_offer_product_match(p_offer_id,true);
end;
$$;

-- Existing human-reviewed decisions become learned exact rules; there is no fuzzy learning.
do $$
declare x record;
begin
  for x in select offer_id,product_id from public.product_match_decisions where method='human_review' and status='accepted' and product_id is not null loop
    perform public.learn_product_match_rules(x.offer_id,x.product_id,null);
  end loop;
end $$;

revoke all on function public.normalize_gtin(text) from public,anon,authenticated;
revoke all on function public.is_valid_gtin(text) from public,anon,authenticated;
revoke all on function public.product_match_signature(bigint) from public,anon,authenticated;
revoke all on function public.learn_product_match_rules(bigint,uuid,text) from public,anon,authenticated;
revoke all on function public.apply_product_match_identity(bigint,uuid,text) from public,anon,authenticated;
revoke all on function public.set_offer_source_identity(bigint,text,text) from public,anon,authenticated;
revoke all on function public.evaluate_offer_product_match(bigint,boolean) from public,anon,authenticated;
revoke all on function public.assign_offer_store_product_id() from public,anon,authenticated;
revoke all on function public.trg_learn_product_match_rules() from public,anon,authenticated;
grant execute on function public.normalize_gtin(text) to service_role;
grant execute on function public.is_valid_gtin(text) to service_role;
grant execute on function public.product_match_signature(bigint) to service_role;
grant execute on function public.learn_product_match_rules(bigint,uuid,text) to service_role;
grant execute on function public.apply_product_match_identity(bigint,uuid,text) to service_role;
grant execute on function public.set_offer_source_identity(bigint,text,text) to service_role;
grant execute on function public.evaluate_offer_product_match(bigint,boolean) to service_role;
grant execute on function public.assign_offer_store_product_id() to service_role;
grant execute on function public.trg_learn_product_match_rules() to service_role;

comment on table public.product_match_learning_rules is 'Task 7: exact learned matching rules created only from accepted human review decisions.';
comment on function public.set_offer_source_identity(bigint,text,text) is 'Task 7 importer entrypoint: stores validated GTIN/retailer id and immediately re-evaluates canonical matching.';
