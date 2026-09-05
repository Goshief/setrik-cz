-- Task 8: full audit-friendly normalization engine.
-- Keeps source values unchanged and derives reusable matching fields in normalization profiles.

create or replace function public.parse_match_package(p_text text)
returns table(
  pack_count integer,
  unit_quantity numeric,
  unit_quantity_unit text,
  total_quantity numeric,
  total_quantity_unit text,
  confidence numeric,
  parser_rule text
)
language plpgsql
immutable
set search_path=public
as $$
declare
  t text:=lower(coalesce(p_text,''));
  m text[];
  c integer;
  q numeric;
  u text;
begin
  t:=replace(t,'×','x');
  t:=regexp_replace(t,'([0-9]),([0-9])','\1.\2','g');

  m:=regexp_match(t,'([0-9]+)[[:space:]]*x[[:space:]]*([0-9]+(?:\.[0-9]+)?)[[:space:]]*(kg|g|ml|l|ks)([^a-z]|$)');
  if m is not null then
    c:=m[1]::integer;
    q:=m[2]::numeric;
    u:=m[3];
    if c>0 and q>0 then
      return query select c,q,u,c*q,u,0.99::numeric,'multipack_title'::text;
      return;
    end if;
  end if;

  m:=regexp_match(t,'([0-9]+(?:\.[0-9]+)?)[[:space:]]*(kg|g|ml|l|ks)([^a-z]|$)');
  if m is not null then
    q:=m[1]::numeric;
    u:=m[2];
    if q>0 then
      return query select 1,q,u,q,u,0.95::numeric,'single_pack_title'::text;
      return;
    end if;
  end if;

  return query select null::integer,null::numeric,null::text,null::numeric,null::text,0::numeric,'not_found'::text;
end;
$$;

create or replace function public.normalize_match_product_name(p_text text)
returns text
language plpgsql
immutable
set search_path=public
as $$
declare
  t text:=public.normalize_match_text(p_text);
begin
  if t is null then return null; end if;
  t:=regexp_replace(t,'(^| )([0-9]+) x ([0-9]+(?:\.[0-9]+)?) *(kg|g|ml|l|ks)( |$)',' ','g');
  t:=regexp_replace(t,'(^| )([0-9]+(?:\.[0-9]+)?) *(kg|g|ml|l|ks)( |$)',' ','g');
  t:=regexp_replace(t,'(^| )(pet|baleni|bal|pack)( |$)',' ','g');
  t:=regexp_replace(t,'[[:space:]]+',' ','g');
  return nullif(btrim(t),'');
end;
$$;

alter table public.product_normalization_profiles
  add column if not exists product_key text,
  add column if not exists pack_count integer,
  add column if not exists unit_quantity numeric,
  add column if not exists unit_quantity_unit text,
  add column if not exists total_quantity numeric,
  add column if not exists total_quantity_unit text,
  add column if not exists package_confidence numeric not null default 0,
  add column if not exists package_source text;

alter table public.offer_normalization_profiles
  add column if not exists product_key text,
  add column if not exists pack_count integer,
  add column if not exists unit_quantity numeric,
  add column if not exists unit_quantity_unit text,
  add column if not exists total_quantity numeric,
  add column if not exists total_quantity_unit text,
  add column if not exists package_confidence numeric not null default 0,
  add column if not exists package_source text;

create index if not exists product_normalization_profiles_product_key_idx
  on public.product_normalization_profiles(product_key);
create index if not exists product_normalization_profiles_pack_idx
  on public.product_normalization_profiles(pack_count,total_quantity_unit,total_quantity);
create index if not exists offer_normalization_profiles_product_key_idx
  on public.offer_normalization_profiles(product_key);
create index if not exists offer_normalization_profiles_pack_idx
  on public.offer_normalization_profiles(pack_count,total_quantity_unit,total_quantity);

create or replace function public.refresh_product_normalization_profile(p_product_id uuid)
returns void
language plpgsql
security invoker
set search_path=public
as $$
declare
  p public.products%rowtype;
  parsed record;
  qv numeric;
  qu text;
  pc integer;
  uq numeric;
  uu text;
  tq numeric;
  tu text;
  package_conf numeric:=0;
  package_source_value text;
  issues jsonb:='[]'::jsonb;
  conf numeric:=0;
  category_key_value text;
  group_prefix text;
  strong_category_mismatch boolean:=false;
begin
  select * into p from public.products where id=p_product_id;
  if not found then return; end if;

  select * into parsed from public.parse_match_package(coalesce(p.name,p.normalized_name));
  pc:=coalesce(nullif(p.pack_count,0),parsed.pack_count,1);
  uq:=coalesce(p.unit_quantity,parsed.unit_quantity);
  uu:=coalesce(nullif(lower(btrim(p.unit_quantity_unit)),''),parsed.unit_quantity_unit);
  tq:=case
    when uq is not null and pc is not null then uq*pc
    when p.quantity_value is not null then p.quantity_value
    else parsed.total_quantity
  end;
  tu:=coalesce(uu,nullif(lower(btrim(p.quantity_unit)),''),parsed.total_quantity_unit);
  package_conf:=case
    when p.pack_count is not null or p.unit_quantity is not null then 1
    else coalesce(parsed.confidence,0)
  end;
  package_source_value:=case when p.pack_count is not null or p.unit_quantity is not null then 'structured_product' else parsed.parser_rule end;

  select normalized_value,normalized_unit into qv,qu
  from public.normalize_match_quantity(tq,tu);
  if qv is null then
    select normalized_value,normalized_unit into qv,qu
    from public.normalize_match_quantity(p.quantity_value,p.quantity_unit);
  end if;

  category_key_value:=public.normalize_match_text(p.category);
  if public.normalize_match_product_name(coalesce(p.normalized_name,p.name)) is not null then conf:=conf+0.40; end if;
  if public.normalize_match_text(p.brand) is not null then conf:=conf+0.15; else issues:=issues||'"missing_brand"'::jsonb; end if;
  if category_key_value is not null then conf:=conf+0.15; else issues:=issues||'"missing_category"'::jsonb; end if;
  if public.normalize_match_text(p.subcategory) is not null then conf:=conf+0.10; else issues:=issues||'"missing_subcategory"'::jsonb; end if;
  if qv is not null and qu is not null then conf:=conf+0.15; else issues:=issues||'"missing_or_unknown_quantity"'::jsonb; end if;
  if package_conf>=0.95 then conf:=conf+0.05; else issues:=issues||'"package_not_parsed"'::jsonb; end if;

  group_prefix:=split_part(coalesce(p.comparable_group_key,''),'|',1);
  strong_category_mismatch:=case group_prefix
    when 'pecivo' then category_key_value is not null and category_key_value not like '%pecivo%'
    when 'mlecne' then category_key_value is not null and category_key_value not like 'mlecne%'
    when 'maso' then category_key_value is not null and category_key_value not like '%maso%'
    when 'ovoce' then category_key_value is not null and category_key_value not like 'ovoce%'
    when 'zelenina' then category_key_value is not null and category_key_value not like '%zelenina%'
    when 'sladkosti' then category_key_value is not null and category_key_value not in ('sladkosti','cukrovinky')
    when 'drogerie' then category_key_value is not null and category_key_value not like 'drogerie%'
    else false end;
  if strong_category_mismatch then
    issues:=issues||'"comparison_group_category_mismatch"'::jsonb;
    conf:=greatest(0,conf-0.20);
  end if;

  insert into public.product_normalization_profiles(
    product_id,name_key,product_key,brand_key,category_key,subcategory_key,quantity_value,quantity_unit,variant_key,
    pack_count,unit_quantity,unit_quantity_unit,total_quantity,total_quantity_unit,package_confidence,package_source,
    confidence,issues,normalization_version,updated_at
  ) values (
    p.id,
    coalesce(public.normalize_match_text(p.normalized_name),public.normalize_match_text(p.name),p.id::text),
    coalesce(public.normalize_match_product_name(coalesce(p.normalized_name,p.name)),public.normalize_match_text(p.name),p.id::text),
    public.normalize_match_text(p.brand),category_key_value,public.normalize_match_text(p.subcategory),qv,qu,public.normalize_match_text(p.variant),
    pc,uq,uu,tq,tu,least(1,package_conf),package_source_value,least(1,conf),issues,'20260905-v2',now()
  ) on conflict(product_id) do update set
    name_key=excluded.name_key,product_key=excluded.product_key,brand_key=excluded.brand_key,category_key=excluded.category_key,
    subcategory_key=excluded.subcategory_key,quantity_value=excluded.quantity_value,quantity_unit=excluded.quantity_unit,
    variant_key=excluded.variant_key,pack_count=excluded.pack_count,unit_quantity=excluded.unit_quantity,
    unit_quantity_unit=excluded.unit_quantity_unit,total_quantity=excluded.total_quantity,total_quantity_unit=excluded.total_quantity_unit,
    package_confidence=excluded.package_confidence,package_source=excluded.package_source,confidence=excluded.confidence,
    issues=excluded.issues,normalization_version=excluded.normalization_version,updated_at=excluded.updated_at;
end;
$$;

create or replace function public.refresh_offer_normalization_profile(p_offer_id bigint)
returns void
language plpgsql
security invoker
set search_path=public
as $$
declare
  o public.offers_raw%rowtype;
  parsed record;
  source_name text;
  qv numeric;
  qu text;
  pc integer;
  uq numeric;
  uu text;
  tq numeric;
  tu text;
  package_conf numeric:=0;
  package_source_value text;
  issues jsonb:='[]'::jsonb;
  conf numeric:=0;
begin
  select * into o from public.offers_raw where id=p_offer_id;
  if not found then return; end if;
  source_name:=coalesce(o.normalized_name_canonical,o.normalized_name,o.extracted_name);
  select * into parsed from public.parse_match_package(source_name);

  pc:=coalesce(nullif(o.multipack_count::integer,0),parsed.pack_count,1);
  uq:=coalesce(o.multipack_item_qty,parsed.unit_quantity);
  uu:=coalesce(nullif(lower(btrim(o.multipack_item_unit)),''),parsed.unit_quantity_unit);
  tq:=case
    when o.multipack_total_base_qty is not null then o.multipack_total_base_qty
    when uq is not null and pc is not null then uq*pc
    else parsed.total_quantity end;
  tu:=coalesce(uu,parsed.total_quantity_unit);
  package_conf:=case
    when o.multipack_count is not null and o.multipack_item_qty is not null and o.multipack_item_unit is not null then 1
    else coalesce(parsed.confidence,0) end;
  package_source_value:=case
    when o.multipack_count is not null and o.multipack_item_qty is not null and o.multipack_item_unit is not null then 'structured_offer'
    else parsed.parser_rule end;

  -- Prefer trusted explicit base quantity, otherwise title-derived package quantity.
  select normalized_value,normalized_unit into qv,qu
  from public.normalize_match_quantity(o.unit_base_qty,o.unit_base);
  if qv is null then
    select normalized_value,normalized_unit into qv,qu
    from public.normalize_match_quantity(tq,tu);
  end if;

  if public.normalize_match_product_name(source_name) is not null then conf:=conf+0.40; end if;
  if public.normalize_match_text(coalesce(o.brand_canonical,o.brand)) is not null then conf:=conf+0.15; else issues:=issues||'"missing_brand"'::jsonb; end if;
  if public.normalize_match_text(coalesce(o.category_canonical,o.category)) is not null then conf:=conf+0.15; else issues:=issues||'"missing_category"'::jsonb; end if;
  if public.normalize_match_text(coalesce(o.subcategory_canonical,o.subcategory)) is not null then conf:=conf+0.10; else issues:=issues||'"missing_subcategory"'::jsonb; end if;
  if qv is not null and qu is not null then conf:=conf+0.15; else issues:=issues||'"missing_or_untrusted_quantity"'::jsonb; end if;
  if package_conf>=0.95 then conf:=conf+0.05; else issues:=issues||'"package_not_parsed"'::jsonb; end if;

  insert into public.offer_normalization_profiles(
    offers_raw_id,name_key,product_key,brand_key,category_key,subcategory_key,quantity_value,quantity_unit,
    pack_count,unit_quantity,unit_quantity_unit,total_quantity,total_quantity_unit,package_confidence,package_source,
    confidence,issues,normalization_version,updated_at
  ) values (
    o.id,
    coalesce(public.normalize_match_text(source_name),o.id::text),
    coalesce(public.normalize_match_product_name(source_name),public.normalize_match_text(source_name),o.id::text),
    public.normalize_match_text(coalesce(o.brand_canonical,o.brand)),public.normalize_match_text(coalesce(o.category_canonical,o.category)),
    public.normalize_match_text(coalesce(o.subcategory_canonical,o.subcategory)),qv,qu,
    pc,uq,uu,tq,tu,least(1,package_conf),package_source_value,least(1,conf),issues,'20260905-v2',now()
  ) on conflict(offers_raw_id) do update set
    name_key=excluded.name_key,product_key=excluded.product_key,brand_key=excluded.brand_key,category_key=excluded.category_key,
    subcategory_key=excluded.subcategory_key,quantity_value=excluded.quantity_value,quantity_unit=excluded.quantity_unit,
    pack_count=excluded.pack_count,unit_quantity=excluded.unit_quantity,unit_quantity_unit=excluded.unit_quantity_unit,
    total_quantity=excluded.total_quantity,total_quantity_unit=excluded.total_quantity_unit,package_confidence=excluded.package_confidence,
    package_source=excluded.package_source,confidence=excluded.confidence,issues=excluded.issues,
    normalization_version=excluded.normalization_version,updated_at=excluded.updated_at;
end;
$$;

-- Recreate triggers so structured pack metadata also refreshes profiles.
drop trigger if exists products_refresh_normalization_profile on public.products;
create trigger products_refresh_normalization_profile
after insert or update of name,normalized_name,brand,category,subcategory,quantity_value,quantity_unit,pack_count,unit_quantity,unit_quantity_unit,variant,comparable_group_key
on public.products for each row execute function public.trg_refresh_product_normalization_profile();

drop trigger if exists offers_raw_refresh_normalization_profile on public.offers_raw;
create trigger offers_raw_refresh_normalization_profile
after insert or update of extracted_name,normalized_name,normalized_name_canonical,brand,brand_canonical,category,category_canonical,subcategory,subcategory_canonical,unit_base,unit_base_qty,multipack_count,multipack_item_qty,multipack_item_unit,multipack_total_base_qty
on public.offers_raw for each row execute function public.trg_refresh_offer_normalization_profile();

do $$ declare r record; begin
  for r in select id from public.products loop perform public.refresh_product_normalization_profile(r.id); end loop;
  for r in select id from public.offers_raw loop perform public.refresh_offer_normalization_profile(r.id); end loop;
end $$;

revoke all on function public.parse_match_package(text) from public,anon,authenticated;
revoke all on function public.normalize_match_product_name(text) from public,anon,authenticated;
grant execute on function public.parse_match_package(text) to service_role;
grant execute on function public.normalize_match_product_name(text) to service_role;

comment on function public.parse_match_package(text) is
  'Task 8: deterministic package parser for single packs and Nx quantity multipacks; does not modify source data.';
