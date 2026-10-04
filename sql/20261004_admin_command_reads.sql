-- Admin-only read of content entries. Direct GET of content_entries is shed
-- in the app client, so the command center uses this function instead.

create or replace function public.admin_list_content_entries()
returns table (
  content_key text,
  has_draft boolean,
  has_seo_title boolean,
  has_seo_description boolean,
  updated_at timestamptz
)
language sql
stable
security definer
set search_path = public
as $$
  select
    c.content_key,
    nullif(trim(c.draft_value), '') is not null,
    nullif(trim(c.seo_title), '') is not null,
    nullif(trim(c.seo_description), '') is not null,
    c.updated_at
  from public.content_entries c
  order by c.updated_at desc nulls last
  limit 200;
$$;

revoke all on function public.admin_list_content_entries() from public;
grant execute on function public.admin_list_content_entries() to service_role;
