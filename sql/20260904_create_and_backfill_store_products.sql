-- Store-specific product registry.
-- Each row identifies one retailer-specific product presentation and links it
-- to the canonical public.products row. Existing leaflet offers are not changed.

create table if not exists public.store_products (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products(id) on delete restrict,
  store_id text not null,
  store_product_key text not null,
  external_id text,
  external_name text not null,
  normalized_external_name text not null,
  brand text,
  ean text,
  external_url text,
  source_image_url text,
  first_seen_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now(),
  metadata jsonb not null default '{}'::jsonb,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint store_products_store_id_not_blank check (btrim(store_id) <> ''),
  constraint store_products_store_product_key_not_blank check (btrim(store_product_key) <> ''),
  constraint store_products_external_id_not_blank check (external_id is null or btrim(external_id) <> ''),
  constraint store_products_external_name_not_blank check (btrim(external_name) <> ''),
  constraint store_products_normalized_name_not_blank check (btrim(normalized_external_name) <> ''),
  constraint store_products_ean_format check (ean is null or ean ~ '^[0-9]{8,14}$'),
  constraint store_products_seen_order check (last_seen_at >= first_seen_at)
);

create unique index if not exists store_products_store_product_key_uidx
  on public.store_products (store_product_key);

create unique index if not exists store_products_store_external_id_uidx
  on public.store_products (store_id, external_id)
  where external_id is not null;

create index if not exists store_products_product_id_idx
  on public.store_products (product_id);

create index if not exists store_products_store_id_idx
  on public.store_products (store_id);

create index if not exists store_products_store_product_idx
  on public.store_products (store_id, product_id);

create index if not exists store_products_ean_idx
  on public.store_products (ean)
  where ean is not null;

create or replace function public.set_store_products_updated_at()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists store_products_set_updated_at on public.store_products;
create trigger store_products_set_updated_at
before update on public.store_products
for each row
execute function public.set_store_products_updated_at();

alter table public.store_products enable row level security;

drop policy if exists "store_products_public_read" on public.store_products;
create policy "store_products_public_read"
on public.store_products
for select
to anon, authenticated
using (is_active = true);

drop policy if exists "store_products_service_role_write" on public.store_products;
create policy "store_products_service_role_write"
on public.store_products
for all
to service_role
using (true)
with check (true);

grant select on public.store_products to anon, authenticated;
grant all on public.store_products to service_role;

comment on table public.store_products is
  'Retailer-specific product identities mapped to canonical public.products.';
comment on column public.store_products.store_product_key is
  'Stable internal retailer-product identity. Backfilled as store_id:product_family_key until a retailer external_id is available.';
comment on column public.store_products.external_id is
  'Retailer-owned SKU/product identifier when available from an official source.';

-- Backfill only real production retailers. Test/e2e store IDs present in
-- offers_raw are intentionally excluded from the product catalog.
with source_rows as (
  select
    o.store_id,
    o.product_family_key,
    p.id as product_id,
    count(*) as offer_count,
    min(o.extracted_name) filter (where coalesce(btrim(o.extracted_name), '') <> '') as external_name,
    min(o.normalized_name_canonical) filter (where coalesce(btrim(o.normalized_name_canonical), '') <> '') as normalized_external_name,
    min(o.brand_canonical) filter (where coalesce(btrim(o.brand_canonical), '') <> '') as brand,
    min(o.image_url) filter (where coalesce(btrim(o.image_url), '') <> '') as source_image_url,
    min(coalesce(o.inserted_at, o.created_at::timestamptz)) as first_seen_at,
    max(coalesce(o.inserted_at, o.created_at::timestamptz)) as last_seen_at,
    array_agg(distinct o.source_type order by o.source_type) filter (where o.source_type is not null) as source_types
  from public.offers_raw o
  join public.products p on p.product_key = o.product_family_key
  where o.store_id in ('albert','billa','globus','kaufland','lidl','penny','tesco')
    and coalesce(btrim(o.product_family_key), '') <> ''
  group by o.store_id, o.product_family_key, p.id
),
candidates as (
  select
    product_id,
    store_id,
    store_id || ':' || product_family_key as store_product_key,
    coalesce(nullif(btrim(external_name), ''), product_family_key) as external_name,
    coalesce(nullif(btrim(normalized_external_name), ''), product_family_key) as normalized_external_name,
    brand,
    source_image_url,
    coalesce(first_seen_at, now()) as first_seen_at,
    coalesce(last_seen_at, first_seen_at, now()) as last_seen_at,
    jsonb_build_object(
      'backfill_source', 'offers_raw',
      'backfill_version', '20260904-store-products-v1',
      'product_family_key', product_family_key,
      'offer_count', offer_count,
      'source_types', coalesce(to_jsonb(source_types), '[]'::jsonb),
      'external_id_status', 'not_available_in_leaflet_source'
    ) as metadata
  from source_rows
)
insert into public.store_products (
  product_id,
  store_id,
  store_product_key,
  external_name,
  normalized_external_name,
  brand,
  source_image_url,
  first_seen_at,
  last_seen_at,
  metadata
)
select
  product_id,
  store_id,
  store_product_key,
  external_name,
  normalized_external_name,
  brand,
  source_image_url,
  first_seen_at,
  last_seen_at,
  metadata
from candidates
on conflict (store_product_key) do nothing;
