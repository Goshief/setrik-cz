create table if not exists public.comparison_groups (
  id uuid primary key default gen_random_uuid(),
  group_key text not null,
  display_name text not null,
  category text,
  subcategory text,
  is_safe_for_substitution boolean not null default false,
  review_status text not null default 'review',
  metadata jsonb not null default '{}'::jsonb,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint comparison_groups_group_key_nonblank check (btrim(group_key) <> ''),
  constraint comparison_groups_display_name_nonblank check (btrim(display_name) <> ''),
  constraint comparison_groups_review_status check (review_status in ('auto','review','approved','rejected')),
  constraint comparison_groups_group_key_unique unique (group_key)
);

create index if not exists comparison_groups_category_idx
  on public.comparison_groups(category);
create index if not exists comparison_groups_safe_idx
  on public.comparison_groups(is_safe_for_substitution)
  where is_active and review_status <> 'rejected';

create or replace function public.set_comparison_groups_updated_at()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists trg_comparison_groups_updated_at on public.comparison_groups;
create trigger trg_comparison_groups_updated_at
before update on public.comparison_groups
for each row execute function public.set_comparison_groups_updated_at();

alter table public.products
  add column if not exists comparison_group_id uuid;

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'products_comparison_group_id_fkey'
      and conrelid = 'public.products'::regclass
  ) then
    alter table public.products
      add constraint products_comparison_group_id_fkey
      foreign key (comparison_group_id)
      references public.comparison_groups(id)
      on delete set null;
  end if;
end;
$$;

create index if not exists products_comparison_group_id_idx
  on public.products(comparison_group_id);

with stats as (
  select
    p.comparable_group_key as group_key,
    count(*) as product_count,
    count(distinct nullif(btrim(p.category), '')) as category_count,
    count(distinct nullif(btrim(p.subcategory), '')) as subcategory_count,
    case
      when count(distinct nullif(btrim(p.category), '')) = 1
        then min(nullif(btrim(p.category), ''))
      else null
    end as category,
    case
      when count(distinct nullif(btrim(p.subcategory), '')) = 1
        then min(nullif(btrim(p.subcategory), ''))
      else null
    end as subcategory
  from public.products p
  where p.is_active
    and p.comparable_group_key is not null
    and btrim(p.comparable_group_key) <> ''
  group by p.comparable_group_key
)
insert into public.comparison_groups (
  group_key,
  display_name,
  category,
  subcategory,
  is_safe_for_substitution,
  review_status,
  metadata
)
select
  s.group_key,
  coalesce(s.subcategory, s.category, s.group_key),
  s.category,
  s.subcategory,
  (s.category_count = 1 and s.subcategory_count = 1),
  case
    when s.category_count = 1 and s.subcategory_count = 1 then 'auto'
    else 'review'
  end,
  jsonb_build_object(
    'backfill_source', 'products.comparable_group_key',
    'backfill_version', '20260904-comparison-groups-v1',
    'product_count', s.product_count,
    'category_count', s.category_count,
    'subcategory_count', s.subcategory_count
  )
from stats s
on conflict (group_key) do nothing;

update public.products p
set comparison_group_id = cg.id
from public.comparison_groups cg
where p.comparison_group_id is null
  and p.comparable_group_key is not null
  and btrim(p.comparable_group_key) <> ''
  and cg.group_key = p.comparable_group_key;

create or replace function public.ensure_product_comparison_group()
returns trigger
language plpgsql
set search_path = public
as $$
declare
  resolved_group_id uuid;
  normalized_key text;
begin
  normalized_key := nullif(btrim(new.comparable_group_key), '');

  if normalized_key is null then
    new.comparison_group_id := null;
    return new;
  end if;

  insert into public.comparison_groups (
    group_key,
    display_name,
    category,
    subcategory,
    is_safe_for_substitution,
    review_status,
    metadata
  ) values (
    normalized_key,
    coalesce(nullif(btrim(new.subcategory), ''), nullif(btrim(new.category), ''), normalized_key),
    nullif(btrim(new.category), ''),
    nullif(btrim(new.subcategory), ''),
    false,
    'review',
    jsonb_build_object('created_by', 'products_trigger')
  )
  on conflict (group_key) do nothing;

  select cg.id
    into resolved_group_id
  from public.comparison_groups cg
  where cg.group_key = normalized_key
    and cg.is_active
  limit 1;

  new.comparison_group_id := resolved_group_id;
  return new;
end;
$$;

drop trigger if exists trg_products_ensure_comparison_group on public.products;
create trigger trg_products_ensure_comparison_group
before insert or update of comparable_group_key on public.products
for each row execute function public.ensure_product_comparison_group();

alter table public.comparison_groups enable row level security;

drop policy if exists comparison_groups_public_read on public.comparison_groups;
create policy comparison_groups_public_read
on public.comparison_groups
for select
to anon, authenticated
using (is_active and review_status <> 'rejected');

drop policy if exists comparison_groups_service_all on public.comparison_groups;
create policy comparison_groups_service_all
on public.comparison_groups
for all
to service_role
using (true)
with check (true);

grant select on public.comparison_groups to anon, authenticated;
grant all on public.comparison_groups to service_role;

revoke all on function public.set_comparison_groups_updated_at() from public, anon, authenticated;
revoke all on function public.ensure_product_comparison_group() from public, anon, authenticated;
grant execute on function public.set_comparison_groups_updated_at() to service_role;
grant execute on function public.ensure_product_comparison_group() to service_role;
