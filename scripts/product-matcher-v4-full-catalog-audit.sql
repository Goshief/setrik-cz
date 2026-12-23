BEGIN; SET LOCAL statement_timeout='120s'; SET LOCAL lock_timeout='3s'; CREATE TEMP TABLE b ON COMMIT DROP AS SELECT d.* FROM offers_raw o CROSS JOIN LATERAL public.evaluate_offer_product_match(o.id,false) d; -- Proposed only; validate in rollback transaction before deployment.
CREATE OR REPLACE FUNCTION public.evaluate_offer_product_match(p_offer_id bigint, p_apply boolean DEFAULT true)
 RETURNS product_match_decisions
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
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
      values(o.id,existing_product,o.store_product_id,'existing_store_product',1,1,'accepted','["existing_store_product_mapping"]','[]','20261223-v3',now(),now())
      on conflict(offer_id) do update set product_id=excluded.product_id,store_product_id=excluded.store_product_id,method=excluded.method,score=1,margin=1,status='accepted',reasons=excluded.reasons,candidates='[]',matcher_version=excluded.matcher_version,decided_at=now(),applied_at=now()
      returning * into outrow;
      return outrow;
    end if;
  end if;

  g:=case when public.is_valid_gtin(o.ean) then public.normalize_gtin(o.ean) else null end;
  if g is not null then
    select count(distinct x.product_id) into identity_count
    from (
      select p.id product_id from public.products p where p.is_active=true and public.normalize_gtin(p.ean)=g
      union
      select sp.product_id from public.store_products sp join public.products p on p.id=sp.product_id and p.is_active=true
      where sp.is_active=true and public.normalize_gtin(sp.ean)=g
    ) x;
    if identity_count=1 then
      select x.product_id into identity_product from (
        select p.id product_id from public.products p where p.is_active=true and public.normalize_gtin(p.ean)=g
        union
        select sp.product_id from public.store_products sp join public.products p on p.id=sp.product_id and p.is_active=true
        where sp.is_active=true and public.normalize_gtin(sp.ean)=g
      ) x limit 1;
      identity_method:='ean'; identity_score:=1;
    end if;
  end if;

  if identity_product is null and nullif(btrim(o.source_external_id),'') is not null then
    select count(distinct sp.product_id) into identity_count
    from public.store_products sp join public.products p on p.id=sp.product_id and p.is_active=true
    where sp.store_id=o.store_id and sp.external_id=btrim(o.source_external_id) and sp.is_active=true;
    if identity_count=1 then
      select sp.product_id into identity_product
      from public.store_products sp join public.products p on p.id=sp.product_id and p.is_active=true
      where sp.store_id=o.store_id and sp.external_id=btrim(o.source_external_id) and sp.is_active=true
      limit 1;
      identity_method:='retailer_external_id'; identity_score:=0.995;
    end if;
  end if;

  if identity_product is null then
    sig:=public.product_match_signature(o.id);
    select lr.id,lr.product_id into rule_id,identity_product
    from public.product_match_learning_rules lr
    join public.products p on p.id=lr.product_id and p.is_active=true
    where lr.status='active' and (
      (g is not null and lr.rule_type='ean' and lr.store_id='' and lr.rule_key=g)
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
    values(o.id,identity_product,new_sp,identity_method,identity_score,1,'accepted',jsonb_build_array(identity_method||'_exact'),'[]','20261223-v3',now(),case when p_apply then now() end)
    on conflict(offer_id) do update set product_id=excluded.product_id,store_product_id=excluded.store_product_id,method=excluded.method,score=excluded.score,margin=excluded.margin,status='accepted',reasons=excluded.reasons,candidates='[]',matcher_version=excluded.matcher_version,decided_at=now(),applied_at=excluded.applied_at
    returning * into outrow;
    if p_apply then
      update public.confidence_review_queue set status='approved',resolved_at=now(),resolution_note='Auto-matched by 20261223-v3 ('||identity_method||')'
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
      and public.match_token_jaccard(op.name_key,pn.name_key)>=0.30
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
      and public.match_token_jaccard(op.name_key,pn.name_key)>=0.30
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
  values(o.id,r.product_id,new_sp,'structured_fuzzy',coalesce(r.score,0),coalesce(r.score,0)-second_score,decision_status,decision_reasons,candidate_json,'20261223-v3',now(),case when decision_status='accepted' and p_apply then now() end)
  on conflict(offer_id) do update set product_id=excluded.product_id,store_product_id=excluded.store_product_id,method=excluded.method,score=excluded.score,margin=excluded.margin,status=excluded.status,reasons=excluded.reasons,candidates=excluded.candidates,matcher_version=excluded.matcher_version,decided_at=now(),applied_at=excluded.applied_at
  returning * into outrow;

  if decision_status in ('review','no_match') and o.store_id in ('albert','billa','globus','kaufland','lidl','penny','tesco','makro','dm','rossmann','coop','terno') then
    insert into public.confidence_review_queue(entity_type,entity_id,feature,risk,retailer_id,reason,status,created_at)
    values('offer',o.id::text,'product_matching',case when decision_status='no_match' then 'high' else 'medium' end,o.store_id,case when decision_status='no_match' then 'Matcher nenašel dostatečně spolehlivý canonical produkt.' else 'Matcher našel kandidáta, ale jistota nebo odstup od druhého kandidáta není dostatečný.' end,'open',now())
    on conflict(entity_type,entity_id,feature) where status='open' and feature='product_matching'
    do update set risk=excluded.risk,reason=excluded.reason,retailer_id=excluded.retailer_id;
  elsif decision_status='accepted' and p_apply then
    update public.confidence_review_queue set status='approved',resolved_at=now(),resolution_note='Auto-matched by 20261223-v3'
    where entity_type='offer' and entity_id=o.id::text and feature='product_matching' and status='open';
  end if;
  return outrow;
end;
$function$
;
 CREATE TEMP TABLE v3 ON COMMIT DROP AS SELECT d.* FROM offers_raw o CROSS JOIN LATERAL public.evaluate_offer_product_match(o.id,false) d; CREATE OR REPLACE FUNCTION public.matcher_v4_clean_name(a text) RETURNS text LANGUAGE sql IMMUTABLE SET search_path TO 'public' AS $fn$
SELECT trim(regexp_replace(regexp_replace(regexp_replace(regexp_replace(lower(coalesce(a,'')), '\m(cena za|max|zaloha na lahev|baleno v ochranne atmosfere|lidl plus)\M.*$', '', 'g'), '\m[0-9]+([.,][0-9]+)?\s*(kg|g|ml|l|ks|kc|cm|rol[ie]|utrzku)\M', ' ', 'g'), '\m[0-9]+([.,][0-9]+)?\M', ' ', 'g'), '\s+', ' ', 'g'));
$fn$;
-- Proposed only; validate in rollback transaction before deployment.
CREATE OR REPLACE FUNCTION public.evaluate_offer_product_match(p_offer_id bigint, p_apply boolean DEFAULT true)
 RETURNS product_match_decisions
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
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
      values(o.id,existing_product,o.store_product_id,'existing_store_product',1,1,'accepted','["existing_store_product_mapping"]','[]','20261223-v4',now(),now())
      on conflict(offer_id) do update set product_id=excluded.product_id,store_product_id=excluded.store_product_id,method=excluded.method,score=1,margin=1,status='accepted',reasons=excluded.reasons,candidates='[]',matcher_version=excluded.matcher_version,decided_at=now(),applied_at=now()
      returning * into outrow;
      return outrow;
    end if;
  end if;

  g:=case when public.is_valid_gtin(o.ean) then public.normalize_gtin(o.ean) else null end;
  if g is not null then
    select count(distinct x.product_id) into identity_count
    from (
      select p.id product_id from public.products p where p.is_active=true and public.normalize_gtin(p.ean)=g
      union
      select sp.product_id from public.store_products sp join public.products p on p.id=sp.product_id and p.is_active=true
      where sp.is_active=true and public.normalize_gtin(sp.ean)=g
    ) x;
    if identity_count=1 then
      select x.product_id into identity_product from (
        select p.id product_id from public.products p where p.is_active=true and public.normalize_gtin(p.ean)=g
        union
        select sp.product_id from public.store_products sp join public.products p on p.id=sp.product_id and p.is_active=true
        where sp.is_active=true and public.normalize_gtin(sp.ean)=g
      ) x limit 1;
      identity_method:='ean'; identity_score:=1;
    end if;
  end if;

  if identity_product is null and nullif(btrim(o.source_external_id),'') is not null then
    select count(distinct sp.product_id) into identity_count
    from public.store_products sp join public.products p on p.id=sp.product_id and p.is_active=true
    where sp.store_id=o.store_id and sp.external_id=btrim(o.source_external_id) and sp.is_active=true;
    if identity_count=1 then
      select sp.product_id into identity_product
      from public.store_products sp join public.products p on p.id=sp.product_id and p.is_active=true
      where sp.store_id=o.store_id and sp.external_id=btrim(o.source_external_id) and sp.is_active=true
      limit 1;
      identity_method:='retailer_external_id'; identity_score:=0.995;
    end if;
  end if;

  if identity_product is null then
    sig:=public.product_match_signature(o.id);
    select lr.id,lr.product_id into rule_id,identity_product
    from public.product_match_learning_rules lr
    join public.products p on p.id=lr.product_id and p.is_active=true
    where lr.status='active' and (
      (g is not null and lr.rule_type='ean' and lr.store_id='' and lr.rule_key=g)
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
    values(o.id,identity_product,new_sp,identity_method,identity_score,1,'accepted',jsonb_build_array(identity_method||'_exact'),'[]','20261223-v4',now(),case when p_apply then now() end)
    on conflict(offer_id) do update set product_id=excluded.product_id,store_product_id=excluded.store_product_id,method=excluded.method,score=excluded.score,margin=excluded.margin,status='accepted',reasons=excluded.reasons,candidates='[]',matcher_version=excluded.matcher_version,decided_at=now(),applied_at=excluded.applied_at
    returning * into outrow;
    if p_apply then
      update public.confidence_review_queue set status='approved',resolved_at=now(),resolution_note='Auto-matched by 20261223-v4 ('||identity_method||')'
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
      public.match_token_jaccard(public.matcher_v4_clean_name(op.name_key),public.matcher_v4_clean_name(pn.name_key)) name_sim,
      (op.brand_key is not null and pn.brand_key=op.brand_key) brand_exact,
      (op.quantity_value is not null and pn.quantity_value is not null and op.quantity_unit=pn.quantity_unit
       and abs(op.quantity_value-pn.quantity_value)<=greatest(0.01,op.quantity_value*0.02)) qty_exact,
      (coalesce(o.multipack_count,1)=coalesce(p.pack_count,1)) pack_exact,
      greatest(0,least(1,
        0.50*public.match_token_jaccard(public.matcher_v4_clean_name(op.name_key),public.matcher_v4_clean_name(pn.name_key))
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
      and public.match_token_jaccard(public.matcher_v4_clean_name(op.name_key),public.matcher_v4_clean_name(pn.name_key))>=0.30
  ), ranked as (select *,row_number() over(order by score desc,name_sim desc,product_id) rn from scored)
  select * into r from ranked where rn=1;

  with scored as (
    select p.id product_id,public.match_token_jaccard(public.matcher_v4_clean_name(op.name_key),public.matcher_v4_clean_name(pn.name_key)) name_sim,
      greatest(0,least(1,
        0.50*public.match_token_jaccard(public.matcher_v4_clean_name(op.name_key),public.matcher_v4_clean_name(pn.name_key))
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
      and public.match_token_jaccard(public.matcher_v4_clean_name(op.name_key),public.matcher_v4_clean_name(pn.name_key))>=0.30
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
  values(o.id,r.product_id,new_sp,'structured_fuzzy',coalesce(r.score,0),coalesce(r.score,0)-second_score,decision_status,decision_reasons,candidate_json,'20261223-v4',now(),case when decision_status='accepted' and p_apply then now() end)
  on conflict(offer_id) do update set product_id=excluded.product_id,store_product_id=excluded.store_product_id,method=excluded.method,score=excluded.score,margin=excluded.margin,status=excluded.status,reasons=excluded.reasons,candidates=excluded.candidates,matcher_version=excluded.matcher_version,decided_at=now(),applied_at=excluded.applied_at
  returning * into outrow;

  if decision_status in ('review','no_match') and o.store_id in ('albert','billa','globus','kaufland','lidl','penny','tesco','makro','dm','rossmann','coop','terno') then
    insert into public.confidence_review_queue(entity_type,entity_id,feature,risk,retailer_id,reason,status,created_at)
    values('offer',o.id::text,'product_matching',case when decision_status='no_match' then 'high' else 'medium' end,o.store_id,case when decision_status='no_match' then 'Matcher nenašel dostatečně spolehlivý canonical produkt.' else 'Matcher našel kandidáta, ale jistota nebo odstup od druhého kandidáta není dostatečný.' end,'open',now())
    on conflict(entity_type,entity_id,feature) where status='open' and feature='product_matching'
    do update set risk=excluded.risk,reason=excluded.reason,retailer_id=excluded.retailer_id;
  elsif decision_status='accepted' and p_apply then
    update public.confidence_review_queue set status='approved',resolved_at=now(),resolution_note='Auto-matched by 20261223-v4'
    where entity_type='offer' and entity_id=o.id::text and feature='product_matching' and status='open';
  end if;
  return outrow;
end;
$function$
;
 CREATE TEMP TABLE v4 ON COMMIT DROP AS SELECT d.* FROM offers_raw o CROSS JOIN LATERAL public.evaluate_offer_product_match(o.id,false) d; SELECT (SELECT jsonb_agg(to_jsonb(x)) FROM (SELECT 'v2' version,count(*) total,count(product_id) candidates,count(*) filter(where status='review') review,count(*) filter(where status='accepted') accepted FROM b UNION ALL SELECT 'v3',count(*),count(product_id),count(*) filter(where status='review'),count(*) filter(where status='accepted') FROM v3 UNION ALL SELECT 'v4',count(*),count(product_id),count(*) filter(where status='review'),count(*) filter(where status='accepted') FROM v4) x) stats,(SELECT jsonb_agg(jsonb_build_object('id',o.id,'offer',o.extracted_name,'candidate',p.name,'status',v4.status,'score',v4.score)) FROM v4 JOIN offers_raw o ON o.id=v4.offer_id LEFT JOIN products p ON p.id=v4.product_id WHERE o.id IN (852,1027,1144,1195)) cases; ROLLBACK;