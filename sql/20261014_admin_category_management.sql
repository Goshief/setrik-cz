-- Category management v1. Apply through a reviewed Supabase migration.
create table if not exists public.catalog_categories (
  id text primary key check (id ~ '^[a-z0-9_]{2,80}$'),
  parent_id text references public.catalog_categories(id) on delete restrict,
  label text not null check (char_length(trim(label)) between 2 and 120),
  description text not null default '',
  image_url text,
  seo_title text,
  seo_description text,
  sort_order integer not null default 0,
  visible boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint catalog_categories_not_self_parent check (parent_id is distinct from id)
);
create index if not exists catalog_categories_parent_order on public.catalog_categories(parent_id,sort_order);
alter table public.catalog_categories enable row level security;
revoke all on public.catalog_categories from anon, authenticated;
grant select on public.catalog_categories to anon, authenticated;
create policy "catalog_categories_public_read_visible" on public.catalog_categories
  for select to anon, authenticated using (visible);
create table if not exists public.catalog_category_changes (
  id bigint generated always as identity primary key,
  category_id text not null,
  action text not null,
  before_data jsonb,
  after_data jsonb,
  actor_id uuid,
  created_at timestamptz not null default now()
);
alter table public.catalog_category_changes enable row level security;
revoke all on public.catalog_category_changes from anon, authenticated;
create table if not exists public.catalog_offer_category_overrides (
  offer_id text primary key,
  category_id text not null references public.catalog_categories(id) on delete restrict,
  actor_id uuid,
  updated_at timestamptz not null default now()
);
alter table public.catalog_offer_category_overrides enable row level security;
revoke all on public.catalog_offer_category_overrides from anon, authenticated;
