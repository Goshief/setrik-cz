-- Bod 9: auditovatelná normalizační vrstva pro matching.
-- Původní source/canonical hodnoty zůstávají beze změny; matcher používá profily níže.

create or replace function public.normalize_match_text(value text)
returns text
language sql
immutable
set search_path = public
as $$
  select nullif(
    btrim(
      regexp_replace(
        regexp_replace(
          translate(lower(coalesce(value, '')),
            'áčďéěíňóřšťúůýž',
            'acdeeinorstuuyz'),
          '([0-9]),([0-9])', '\1.\2', 'g'
        ),
        '[^a-z0-9.%]+', ' ', 'g'
      )
    ),
    ''
  );
$$;

create or replace function public.normalize_match_quantity(value numeric, unit text)
returns table(normalized_value numeric, normalized_unit text)
language sql
immutable
set search_path = public
as $$
  select
    case
      when value is null or value <= 0 then null
      when lower(btrim(coalesce(unit, ''))) in ('g','gram','grams') then value / 1000.0
      when lower(btrim(coalesce(unit, ''))) in ('kg','kilogram','kilograms') then value
      when lower(btrim(coalesce(unit, ''))) in ('ml','milliliter','millilitre') then value / 1000.0
      when lower(btrim(coalesce(unit, ''))) in ('l','lt','liter','litre') then value
      when lower(btrim(coalesce(unit, ''))) in ('ks','pc','pcs','piece','pieces') then value
      else null
    end,
    case
      when value is null or value <= 0 then null
      when lower(btrim(coalesce(unit, ''))) in ('g','gram','grams','kg','kilogram','kilograms') then 'kg'
      when lower(btrim(coalesce(unit, ''))) in ('ml','milliliter','millilitre','l','lt','liter','litre') then 'l'
      when lower(btrim(coalesce(unit, ''))) in ('ks','pc','pcs','piece','pieces') then 'ks'
      else null
    end;
$$;

create table if not exists public.product_normalization_profiles (
  product_id uuid primary key references public.products(id) on delete cascade,
  name_key text not null,
  brand_key text,
  category_key text,
  subcategory_key text,
  quantity_value numeric,
  quantity_unit text,
  variant_key text,
  confidence numeric not null default 0,
  issues jsonb not null default '[]'::jsonb,
  normalization_version text not null default '20260904-v1',
  updated_at timestamptz not null default now(),
  constraint product_normalization_profiles_confidence_chk check (confidence between 0 and 1),
  constraint product_normalization_profiles_quantity_unit_chk check (quantity_unit is null or quantity_unit in ('kg','l','ks')),
  constraint product_normalization_profiles_issues_array_chk check (jsonb_typeof(issues) = 'array')
);

create index if not exists product_normalization_profiles_name_idx on public.product_normalization_profiles(name_key);
create index if not exists product_normalization_profiles_brand_idx on public.product_normalization_profiles(brand_key);
create index if not exists product_normalization_profiles_category_idx on public.product_normalization_profiles(category_key, subcategory_key);
create index if not exists product_normalization_profiles_quantity_idx on public.product_normalization_profiles(quantity_unit, quantity_value);

create table if not exists public.offer_normalization_profiles (
  offers_raw_id bigint primary key references public.offers_raw(id) on delete cascade,
  name_key text not null,
  brand_key text,
  category_key text,
  subcategory_key text,
  quantity_value numeric,
  quantity_unit text,
  confidence numeric not null default 0,
  issues jsonb not null default '[]'::jsonb,
  normalization_version text not null default '20260904-v1',
  updated_at timestamptz not null default now(),
  constraint offer_normalization_profiles_confidence_chk check (confidence between 0 and 1),
  constraint offer_normalization_profiles_quantity_unit_chk check (quantity_unit is null or quantity_unit in ('kg','l','ks')),
  constraint offer_normalization_profiles_issues_array_chk check (jsonb_typeof(issues) = 'array')
);

create index if not exists offer_normalization_profiles_name_idx on public.offer_normalization_profiles(name_key);
create index if not exists offer_normalization_profiles_brand_idx on public.offer_normalization_profiles(brand_key);
create index if not exists offer_normalization_profiles_category_idx on public.offer_normalization_profiles(category_key, subcategory_key);
create index if not exists offer_normalization_profiles_quantity_idx on public.offer_normalization_profiles(quantity_unit, quantity_value);

create or replace function public.refresh_product_normalization_profile(p_product_id uuid)
returns void
language plpgsql
security invoker
set search_path = public
as $$
declare
  p public.products%rowtype;
  qv numeric;
  qu text;
  issues jsonb := '[]'::jsonb;
  conf numeric := 0;
  group_prefix text;
begin
  select * into p from public.products where id = p_product_id;
  if not found then return; end if;

  select normalized_value, normalized_unit into qv, qu
  from public.normalize_match_quantity(p.quantity_value, p.quantity_unit);

  if public.normalize_match_text(p.normalized_name) is not null then conf := conf + 0.40; end if;
  if public.normalize_match_text(p.brand) is not null then conf := conf + 0.15; else issues := issues || '"missing_brand"'::jsonb; end if;
  if public.normalize_match_text(p.category) is not null then conf := conf + 0.15; else issues := issues || '"missing_category"'::jsonb; end if;
  if public.normalize_match_text(p.subcategory) is not null then conf := conf + 0.10; else issues := issues || '"missing_subcategory"'::jsonb; end if;
  if qv is not null and qu is not null then conf := conf + 0.20; else issues := issues || '"missing_or_unknown_quantity"'::jsonb; end if;

  group_prefix := split_part(coalesce(p.comparable_group_key, ''), '|', 1);
  if group_prefix <> '' and public.normalize_match_text(p.category) is not null
     and public.normalize_match_text(group_prefix) <> public.normalize_match_text(p.category)
     and group_prefix in ('pecivo','mlecne','maso','napoje','ovoce','zelenina','sladkosti','drogerie','trvanlive') then
    issues := issues || '"comparison_group_category_mismatch"'::jsonb;
    conf := greatest(0, conf - 0.20);
  end if;

  insert into public.product_normalization_profiles(
    product_id,name_key,brand_key,category_key,subcategory_key,quantity_value,quantity_unit,variant_key,confidence,issues,normalization_version,updated_at
  ) values (
    p.id,
    coalesce(public.normalize_match_text(p.normalized_name), public.normalize_match_text(p.name), p.id::text),
    public.normalize_match_text(p.brand),
    public.normalize_match_text(p.category),
    public.normalize_match_text(p.subcategory),
    qv,qu,public.normalize_match_text(p.variant),least(1,conf),issues,'20260904-v1',now()
  )
  on conflict (product_id) do update set
    name_key=excluded.name_key, brand_key=excluded.brand_key, category_key=excluded.category_key,
    subcategory_key=excluded.subcategory_key, quantity_value=excluded.quantity_value, quantity_unit=excluded.quantity_unit,
    variant_key=excluded.variant_key, confidence=excluded.confidence, issues=excluded.issues,
    normalization_version=excluded.normalization_version, updated_at=excluded.updated_at;
end;
$$;

create or replace function public.refresh_offer_normalization_profile(p_offer_id bigint)
returns void
language plpgsql
security invoker
set search_path = public
as $$
declare
  o public.offers_raw%rowtype;
  qv numeric;
  qu text;
  issues jsonb := '[]'::jsonb;
  conf numeric := 0;
begin
  select * into o from public.offers_raw where id = p_offer_id;
  if not found then return; end if;

  -- OCR pack_qty bez unit_base není dost spolehlivé (např. 1 g místo neznámé gramáže).
  select normalized_value, normalized_unit into qv, qu
  from public.normalize_match_quantity(o.unit_base_qty, o.unit_base);

  if public.normalize_match_text(coalesce(o.normalized_name_canonical,o.normalized_name,o.extracted_name)) is not null then conf := conf + 0.40; end if;
  if public.normalize_match_text(coalesce(o.brand_canonical,o.brand)) is not null then conf := conf + 0.15; else issues := issues || '"missing_brand"'::jsonb; end if;
  if public.normalize_match_text(coalesce(o.category_canonical,o.category)) is not null then conf := conf + 0.15; else issues := issues || '"missing_category"'::jsonb; end if;
  if public.normalize_match_text(coalesce(o.subcategory_canonical,o.subcategory)) is not null then conf := conf + 0.10; else issues := issues || '"missing_subcategory"'::jsonb; end if;
  if qv is not null and qu is not null then conf := conf + 0.20; else issues := issues || '"missing_or_untrusted_quantity"'::jsonb; end if;

  insert into public.offer_normalization_profiles(
    offers_raw_id,name_key,brand_key,category_key,subcategory_key,quantity_value,quantity_unit,confidence,issues,normalization_version,updated_at
  ) values (
    o.id,
    coalesce(public.normalize_match_text(coalesce(o.normalized_name_canonical,o.normalized_name,o.extracted_name)), o.id::text),
    public.normalize_match_text(coalesce(o.brand_canonical,o.brand)),
    public.normalize_match_text(coalesce(o.category_canonical,o.category)),
    public.normalize_match_text(coalesce(o.subcategory_canonical,o.subcategory)),
    qv,qu,least(1,conf),issues,'20260904-v1',now()
  )
  on conflict (offers_raw_id) do update set
    name_key=excluded.name_key, brand_key=excluded.brand_key, category_key=excluded.category_key,
    subcategory_key=excluded.subcategory_key, quantity_value=excluded.quantity_value, quantity_unit=excluded.quantity_unit,
    confidence=excluded.confidence, issues=excluded.issues,
    normalization_version=excluded.normalization_version, updated_at=excluded.updated_at;
end;
$$;

create or replace function public.trg_refresh_product_normalization_profile()
returns trigger language plpgsql set search_path=public as $$
begin
  perform public.refresh_product_normalization_profile(new.id);
  return new;
end $$;

create or replace function public.trg_refresh_offer_normalization_profile()
returns trigger language plpgsql set search_path=public as $$
begin
  perform public.refresh_offer_normalization_profile(new.id);
  return new;
end $$;

drop trigger if exists products_refresh_normalization_profile on public.products;
create trigger products_refresh_normalization_profile
after insert or update of name,normalized_name,brand,category,subcategory,quantity_value,quantity_unit,variant,comparable_group_key
on public.products for each row execute function public.trg_refresh_product_normalization_profile();

drop trigger if exists offers_raw_refresh_normalization_profile on public.offers_raw;
create trigger offers_raw_refresh_normalization_profile
after insert or update of extracted_name,normalized_name,normalized_name_canonical,brand,brand_canonical,category,category_canonical,subcategory,subcategory_canonical,unit_base,unit_base_qty
on public.offers_raw for each row execute function public.trg_refresh_offer_normalization_profile();

do $$ declare r record; begin
  for r in select id from public.products loop perform public.refresh_product_normalization_profile(r.id); end loop;
  for r in select id from public.offers_raw loop perform public.refresh_offer_normalization_profile(r.id); end loop;
end $$;

alter table public.product_normalization_profiles enable row level security;
alter table public.offer_normalization_profiles enable row level security;

drop policy if exists product_normalization_profiles_service_all on public.product_normalization_profiles;
create policy product_normalization_profiles_service_all on public.product_normalization_profiles for all to service_role using (true) with check (true);
drop policy if exists offer_normalization_profiles_service_all on public.offer_normalization_profiles;
create policy offer_normalization_profiles_service_all on public.offer_normalization_profiles for all to service_role using (true) with check (true);

grant all on public.product_normalization_profiles to service_role;
grant all on public.offer_normalization_profiles to service_role;
revoke all on public.product_normalization_profiles from anon, authenticated;
revoke all on public.offer_normalization_profiles from anon, authenticated;
revoke all on function public.normalize_match_text(text) from public, anon, authenticated;
revoke all on function public.normalize_match_quantity(numeric,text) from public, anon, authenticated;
revoke all on function public.refresh_product_normalization_profile(uuid) from public, anon, authenticated;
revoke all on function public.refresh_offer_normalization_profile(bigint) from public, anon, authenticated;
revoke all on function public.trg_refresh_product_normalization_profile() from public, anon, authenticated;
revoke all on function public.trg_refresh_offer_normalization_profile() from public, anon, authenticated;
grant execute on function public.normalize_match_text(text) to service_role;
grant execute on function public.normalize_match_quantity(numeric,text) to service_role;
grant execute on function public.refresh_product_normalization_profile(uuid) to service_role;
grant execute on function public.refresh_offer_normalization_profile(bigint) to service_role;
grant execute on function public.trg_refresh_product_normalization_profile() to service_role;
grant execute on function public.trg_refresh_offer_normalization_profile() to service_role;
