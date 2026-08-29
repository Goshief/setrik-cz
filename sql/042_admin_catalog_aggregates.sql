-- =========================================================
-- 042_admin_catalog_aggregates.sql
-- Exact, bounded server-side catalog aggregates for /admin.
-- Apply only after read-only verification of offers_visible columns.
-- =========================================================

begin;

create or replace function public.admin_category_counts(
  p_search text default null,
  p_offset integer default 0,
  p_limit integer default 25,
  p_sort text default 'category',
  p_direction text default 'asc'
)
returns table(category text, offer_count bigint, total_count bigint)
language sql
stable
security definer
set search_path = pg_catalog, public
as $$
  with grouped as (
    select btrim(o.category) as category, count(*)::bigint as offer_count
    from public.offers_visible o
    where nullif(btrim(o.category), '') is not null
      and (
        nullif(btrim(p_search), '') is null
        or o.category ilike '%' || p_search || '%'
      )
    group by btrim(o.category)
  ),
  counted as (
    select g.*, count(*) over ()::bigint as total_count
    from grouped g
  )
  select c.category, c.offer_count, c.total_count
  from counted c
  order by
    case when p_sort = 'count' and p_direction = 'asc' then c.offer_count end asc,
    case when p_sort = 'count' and p_direction = 'desc' then c.offer_count end desc,
    case when p_sort <> 'count' and p_direction = 'desc' then c.category end desc,
    c.category asc
  offset greatest(coalesce(p_offset, 0), 0)
  limit greatest(1, least(coalesce(p_limit, 25), 50));
$$;

revoke all on function public.admin_category_counts(text, integer, integer, text, text)
  from public, anon, authenticated;
grant execute on function public.admin_category_counts(text, integer, integer, text, text)
  to service_role;

create or replace function public.admin_product_family_counts(
  p_search text default null,
  p_offset integer default 0,
  p_limit integer default 25,
  p_sort text default 'family',
  p_direction text default 'asc'
)
returns table(
  family_key text,
  representative_offer_id text,
  title text,
  brand text,
  category text,
  offer_count bigint,
  store_count bigint,
  total_count bigint
)
language sql
stable
security definer
set search_path = pg_catalog, public
as $$
  with grouped as (
    select
      btrim(o.product_family_key) as family_key,
      min(o.id::text) as representative_offer_id,
      min(nullif(btrim(o.extracted_name), '')) as title,
      min(nullif(btrim(o.brand), '')) as brand,
      min(nullif(btrim(o.category), '')) as category,
      count(*)::bigint as offer_count,
      count(distinct o.store_id)::bigint as store_count
    from public.offers_visible o
    where nullif(btrim(o.product_family_key), '') is not null
      and (
        nullif(btrim(p_search), '') is null
        or o.product_family_key ilike '%' || p_search || '%'
        or o.extracted_name ilike '%' || p_search || '%'
        or o.brand ilike '%' || p_search || '%'
        or o.category ilike '%' || p_search || '%'
      )
    group by btrim(o.product_family_key)
  ),
  counted as (
    select g.*, count(*) over ()::bigint as total_count
    from grouped g
  )
  select
    c.family_key,
    c.representative_offer_id,
    c.title,
    c.brand,
    c.category,
    c.offer_count,
    c.store_count,
    c.total_count
  from counted c
  order by
    case when p_sort = 'count' and p_direction = 'asc' then c.offer_count end asc,
    case when p_sort = 'count' and p_direction = 'desc' then c.offer_count end desc,
    case when p_sort = 'title' and p_direction = 'asc' then c.title end asc,
    case when p_sort = 'title' and p_direction = 'desc' then c.title end desc,
    case when p_sort = 'brand' and p_direction = 'asc' then c.brand end asc,
    case when p_sort = 'brand' and p_direction = 'desc' then c.brand end desc,
    case when p_sort = 'category' and p_direction = 'asc' then c.category end asc,
    case when p_sort = 'category' and p_direction = 'desc' then c.category end desc,
    case when p_direction = 'desc' then c.family_key end desc,
    c.family_key asc
  offset greatest(coalesce(p_offset, 0), 0)
  limit greatest(1, least(coalesce(p_limit, 25), 50));
$$;

revoke all on function public.admin_product_family_counts(text, integer, integer, text, text)
  from public, anon, authenticated;
grant execute on function public.admin_product_family_counts(text, integer, integer, text, text)
  to service_role;

commit;
