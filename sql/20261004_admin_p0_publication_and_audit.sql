-- P0: unpublished leaflets stay off the public catalog, and admin edits keep a revert log.

create or replace function public.get_active_leaflet_documents()
returns table (
  id uuid,
  retailer_id text,
  source_url text,
  valid_from date,
  valid_to date,
  created_at timestamptz,
  page_count integer,
  filename text,
  has_stored_document boolean
)
language sql
stable
security definer
set search_path = public
as $$
  with eligible as (
    select
      d.*,
      coalesce(
        substring(lower(coalesce(d.storage_path, '')) from '__([a-f0-9]{16})[.]pdf$'),
        nullif(lower(trim(d.source_url)), ''),
        nullif(lower(trim(d.storage_path)), ''),
        d.id::text
      ) as doc_identity
    from public.leaflet_documents d
    where d.valid_from is not null
      and d.valid_to is not null
      and current_date between d.valid_from and d.valid_to
      and coalesce(lower(trim(d.processing_status)), '') not in (
        'failed','error','rejected','cancelled','canceled','draft','archived'
      )
      and nullif(trim(d.storage_bucket), '') is not null
      and nullif(trim(d.storage_path), '') is not null
      and lower(coalesce(d.storage_path, '')) like '%.pdf'
  ), ranked as (
    select
      e.*,
      row_number() over (
        partition by lower(trim(e.retailer_id)), e.doc_identity
        order by (e.cover_storage_path is not null) desc, e.created_at desc, e.id desc
      ) as duplicate_rank
    from eligible e
  )
  select
    r.id,
    r.retailer_id,
    r.source_url,
    r.valid_from,
    r.valid_to,
    r.created_at,
    r.page_count,
    r.filename,
    true as has_stored_document
  from ranked r
  where r.duplicate_rank = 1
  order by r.created_at desc, r.retailer_id, r.valid_from desc;
$$;

revoke all on function public.get_active_leaflet_documents() from public;
grant execute on function public.get_active_leaflet_documents() to anon, authenticated, service_role;

create table if not exists public.admin_change_log (
  id uuid primary key default gen_random_uuid(),
  actor_email text,
  entity_type text not null,
  entity_id text not null,
  action text not null,
  before_value jsonb,
  after_value jsonb,
  created_at timestamptz not null default now(),
  reverted_at timestamptz
);

alter table public.admin_change_log enable row level security;
revoke all on table public.admin_change_log from public, anon, authenticated;
