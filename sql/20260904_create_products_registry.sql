-- Canonical product registry for cross-store product identity.
-- This table is intentionally independent from leaflet offers: offers remain
-- source observations, while products become the stable product identity.

create table if not exists public.products (
  id uuid primary key default gen_random_uuid(),
  product_key text not null,
  ean text,
  name text not null,
  normalized_name text not null,
  brand text,
  category text,
  subcategory text,
  quantity_value numeric,
  quantity_unit text,
  pack_count integer,
  unit_quantity numeric,
  unit_quantity_unit text,
  variant text,
  product_family_key text,
  comparable_group_key text,
  metadata jsonb not null default '{}'::jsonb,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint products_product_key_not_blank check (btrim(product_key) <> ''),
  constraint products_name_not_blank check (btrim(name) <> ''),
  constraint products_normalized_name_not_blank check (btrim(normalized_name) <> ''),
  constraint products_ean_format check (ean is null or ean ~ '^[0-9]{8,14}$'),
  constraint products_quantity_positive check (quantity_value is null or quantity_value > 0),
  constraint products_pack_count_positive check (pack_count is null or pack_count > 0),
  constraint products_unit_quantity_positive check (unit_quantity is null or unit_quantity > 0)
);

create unique index if not exists products_product_key_uidx
  on public.products (product_key);

create unique index if not exists products_ean_uidx
  on public.products (ean)
  where ean is not null;

create index if not exists products_normalized_name_idx
  on public.products (normalized_name);

create index if not exists products_family_key_idx
  on public.products (product_family_key)
  where product_family_key is not null;

create index if not exists products_comparable_group_key_idx
  on public.products (comparable_group_key)
  where comparable_group_key is not null;

create or replace function public.set_products_updated_at()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists products_set_updated_at on public.products;
create trigger products_set_updated_at
before update on public.products
for each row
execute function public.set_products_updated_at();

alter table public.products enable row level security;

create policy "products_public_read"
on public.products
for select
to anon, authenticated
using (is_active = true);

create policy "products_service_role_write"
on public.products
for all
to service_role
using (true)
with check (true);

grant select on public.products to anon, authenticated;
grant all on public.products to service_role;

comment on table public.products is
  'Stable canonical product identity shared by leaflet offers and future store catalog offers.';
comment on column public.products.product_key is
  'Stable textual bridge to the existing canonical offer product_key identity.';
comment on column public.products.comparable_group_key is
  'Groups comparable products without claiming exact SKU identity.';
