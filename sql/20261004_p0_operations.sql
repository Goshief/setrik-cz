-- P0 provozní základ administrace.
-- Role administrátorů, stav publikace letáku oddělený od zdrojového souboru
-- a audit, ze kterého jde text vrátit. Existující letáky zůstávají aktivní.

begin;

alter table public.admin_users
  add column if not exists role text;

update public.admin_users
set role = 'owner'
where role is null or btrim(role) = '';

alter table public.admin_users
  alter column role set default 'owner';

do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'admin_users_role_check'
  ) then
    alter table public.admin_users
      add constraint admin_users_role_check
      check (role in (
        'owner', 'content', 'offers', 'marketing', 'analyst',
        'support', 'finance', 'technical', 'partner'
      ));
  end if;
end $$;

alter table public.admin_users
  alter column role set not null;

alter table public.leaflet_documents
  add column if not exists publication_status text,
  add column if not exists editorial_summary text,
  add column if not exists location_label text,
  add column if not exists linked_offer_ids jsonb not null default '[]'::jsonb,
  add column if not exists page_assets jsonb not null default '[]'::jsonb;

update public.leaflet_documents
set publication_status = 'active'
where publication_status is null or btrim(publication_status) = '';

alter table public.leaflet_documents
  alter column publication_status set default 'active';

do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'leaflet_documents_publication_status_check'
  ) then
    alter table public.leaflet_documents
      add constraint leaflet_documents_publication_status_check
      check (publication_status in ('draft', 'review', 'scheduled', 'active', 'archived'));
  end if;
end $$;

alter table public.leaflet_documents
  alter column publication_status set not null;

create table if not exists public.leaflet_change_audit (
  id uuid primary key default gen_random_uuid(),
  leaflet_id uuid not null references public.leaflet_documents(id) on delete cascade,
  action text not null,
  field_group text not null,
  previous_payload jsonb,
  next_payload jsonb,
  actor_user_id uuid,
  actor_email text,
  created_at timestamptz not null default now(),
  constraint leaflet_change_audit_group_check
    check (field_group in ('editorial', 'source_file', 'publication', 'links'))
);

create index if not exists leaflet_change_audit_leaflet_idx
  on public.leaflet_change_audit (leaflet_id, created_at desc);

alter table public.leaflet_change_audit enable row level security;

drop function if exists public.admin_list_leaflet_documents();

create function public.admin_list_leaflet_documents()
returns table (
  id uuid,
  retailer_id text,
  filename text,
  source_url text,
  valid_from date,
  valid_to date,
  page_count integer,
  created_at timestamptz,
  has_cover boolean,
  has_pdf_file boolean,
  processing_status text,
  publication_status text,
  editorial_summary text,
  location_label text,
  linked_offer_ids jsonb,
  page_assets jsonb
)
language sql
stable
security definer
set search_path = public
as $$
  select
    d.id,
    d.retailer_id,
    d.filename,
    d.source_url,
    d.valid_from,
    d.valid_to,
    d.page_count,
    d.created_at,
    nullif(trim(d.cover_storage_path), '') is not null,
    nullif(trim(d.storage_path), '') is not null,
    d.processing_status,
    d.publication_status,
    d.editorial_summary,
    d.location_label,
    d.linked_offer_ids,
    d.page_assets
  from public.leaflet_documents d
  order by d.created_at desc
  limit 200;
$$;

drop function if exists public.admin_get_leaflet_document(uuid);

create function public.admin_get_leaflet_document(target uuid)
returns table (
  id uuid,
  retailer_id text,
  filename text,
  source_url text,
  valid_from date,
  valid_to date,
  storage_bucket text,
  storage_path text,
  cover_storage_path text,
  processing_status text,
  publication_status text,
  editorial_summary text,
  location_label text,
  linked_offer_ids jsonb,
  page_assets jsonb
)
language sql
stable
security definer
set search_path = public
as $$
  select
    d.id,
    d.retailer_id,
    d.filename,
    d.source_url,
    d.valid_from,
    d.valid_to,
    d.storage_bucket,
    d.storage_path,
    d.cover_storage_path,
    d.processing_status,
    d.publication_status,
    d.editorial_summary,
    d.location_label,
    d.linked_offer_ids,
    d.page_assets
  from public.leaflet_documents d
  where d.id = target;
$$;

revoke all on function public.admin_list_leaflet_documents() from public;
revoke all on function public.admin_get_leaflet_document(uuid) from public;
grant execute on function public.admin_list_leaflet_documents() to service_role;
grant execute on function public.admin_get_leaflet_document(uuid) to service_role;

-- Veřejný katalog. Když funkce v databázi ještě není, vznikne se stejnými
-- sloupci, které čte aplikace, a koncepty ani archiv nevrací.
do $$
begin
  if to_regprocedure('public.get_active_leaflet_documents()') is null then
    execute $fn$
      create function public.get_active_leaflet_documents()
      returns table (
        id uuid,
        retailer_id text,
        filename text,
        source_url text,
        valid_from date,
        valid_to date,
        page_count integer,
        created_at timestamptz,
        storage_bucket text,
        storage_path text,
        processing_status text,
        publication_status text,
        has_stored_document boolean
      )
      language sql
      stable
      security invoker
      set search_path = public
      as $body$
        select
          d.id,
          d.retailer_id,
          d.filename,
          d.source_url,
          d.valid_from,
          d.valid_to,
          d.page_count,
          d.created_at,
          d.storage_bucket,
          d.storage_path,
          d.processing_status,
          d.publication_status,
          nullif(trim(d.storage_path), '') is not null
        from public.leaflet_documents d
        where d.valid_from <= (timezone('Europe/Prague', now()))::date
          and d.valid_to >= (timezone('Europe/Prague', now()))::date
          and nullif(trim(d.storage_path), '') is not null
          and d.publication_status in ('active', 'scheduled')
          and d.processing_status not in ('failed', 'error', 'rejected', 'cancelled', 'draft', 'review', 'archived')
        order by d.created_at desc
        limit 50;
      $body$
    $fn$;
    execute 'revoke all on function public.get_active_leaflet_documents() from public';
    execute 'grant execute on function public.get_active_leaflet_documents() to anon, authenticated, service_role';
  end if;
end $$;

commit;
