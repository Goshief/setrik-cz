-- =========================================================
-- 042_web_analytics.sql
-- First-party web analytics for setrik.cz (Cloudflare).
-- Replaces Vercel Web Analytics, which cannot collect events off Vercel.
-- Applied to Setrik Clean (hghbllmoecgjltzyfljk) as migration web_analytics.
-- Access model: no anon/authenticated SELECT or INSERT of the event store.
-- Inserts and admin reads go through server endpoints using service_role.
-- Retention intent: raw events ~90 days; no automatic delete in this phase.
-- =========================================================

begin;

create table if not exists public.analytics_events (
  id uuid primary key default gen_random_uuid(),
  event_id text not null,
  event_name text not null,
  occurred_at timestamptz not null,
  anonymous_id text not null,
  authenticated_user_id uuid null,
  session_id text not null,
  pathname text null,
  referrer text null,
  utm_source text null,
  utm_medium text null,
  utm_campaign text null,
  utm_term text null,
  utm_content text null,
  device_category text null,
  browser_family text null,
  country text null,
  region text null,
  entity_type text null,
  entity_id text null,
  offer_id text null,
  store_id text null,
  category text null,
  search_query text null,
  search_query_normalized text null,
  properties jsonb not null default '{}'::jsonb,
  schema_version integer not null default 1,
  created_at timestamptz not null default now(),
  constraint analytics_events_event_id_key unique (event_id),
  constraint analytics_events_event_id_len check (char_length(event_id) <= 240),
  constraint analytics_events_anonymous_id_len check (char_length(anonymous_id) <= 64),
  constraint analytics_events_session_id_len check (char_length(session_id) <= 64),
  constraint analytics_events_name_len check (char_length(event_name) <= 80)
);

create table if not exists public.analytics_sessions (
  session_id text primary key,
  anonymous_id text not null,
  authenticated_user_id uuid null,
  started_at timestamptz not null,
  last_activity_at timestamptz not null,
  landing_pathname text null,
  last_pathname text null,
  initial_referrer text null,
  utm_source text null,
  utm_medium text null,
  utm_campaign text null,
  utm_term text null,
  utm_content text null,
  is_returning boolean not null default false,
  event_count integer not null default 0,
  created_at timestamptz not null default now(),
  constraint analytics_sessions_session_id_len check (char_length(session_id) <= 64),
  constraint analytics_sessions_anonymous_id_len check (char_length(anonymous_id) <= 64)
);

comment on table public.analytics_events is
  'First-party web analytics events. No raw IPs, tokens, cookies, or full user-agents.';
comment on table public.analytics_sessions is
  'Lightweight analytics sessions (not auth sessions). Client timeout is 30 minutes of inactivity.';

create index if not exists idx_analytics_events_occurred_at
  on public.analytics_events (occurred_at desc);
create index if not exists idx_analytics_events_name_occurred
  on public.analytics_events (event_name, occurred_at desc);
create index if not exists idx_analytics_events_session_occurred
  on public.analytics_events (session_id, occurred_at);
create index if not exists idx_analytics_events_pathname_occurred
  on public.analytics_events (pathname, occurred_at desc)
  where pathname is not null;
create index if not exists idx_analytics_sessions_activity
  on public.analytics_sessions (last_activity_at desc);

alter table public.analytics_events enable row level security;
alter table public.analytics_sessions enable row level security;

revoke all on table public.analytics_events from public, anon, authenticated;
revoke all on table public.analytics_sessions from public, anon, authenticated;
grant all on table public.analytics_events to service_role;
grant all on table public.analytics_sessions to service_role;

create or replace function public.analytics_event_counts(
  p_from timestamptz,
  p_to timestamptz
)
returns table(event_name text, event_count bigint, session_count bigint, visitor_count bigint)
language sql
stable
security definer
set search_path = pg_catalog, public
as $$
  select
    e.event_name,
    count(*)::bigint as event_count,
    count(distinct e.session_id)::bigint as session_count,
    count(distinct e.anonymous_id)::bigint as visitor_count
  from public.analytics_events e
  where e.occurred_at >= p_from
    and e.occurred_at < p_to
  group by e.event_name;
$$;

create or replace function public.analytics_session_counts(
  p_from timestamptz,
  p_to timestamptz
)
returns table(session_count bigint, new_visitor_count bigint, returning_visitor_count bigint)
language sql
stable
security definer
set search_path = pg_catalog, public
as $$
  select
    count(*)::bigint,
    count(*) filter (where s.is_returning = false)::bigint,
    count(*) filter (where s.is_returning = true)::bigint
  from public.analytics_sessions s
  where s.started_at >= p_from
    and s.started_at < p_to;
$$;

create or replace function public.analytics_top_paths(
  p_from timestamptz,
  p_to timestamptz,
  p_limit integer default 10
)
returns table(pathname text, page_views bigint, session_count bigint)
language sql
stable
security definer
set search_path = pg_catalog, public
as $$
  select
    coalesce(e.pathname, '/') as pathname,
    count(*)::bigint as page_views,
    count(distinct e.session_id)::bigint as session_count
  from public.analytics_events e
  where e.occurred_at >= p_from
    and e.occurred_at < p_to
    and e.event_name = 'page_view'
  group by coalesce(e.pathname, '/')
  order by count(*) desc
  limit greatest(1, least(coalesce(p_limit, 10), 50));
$$;

revoke all on function public.analytics_event_counts(timestamptz, timestamptz)
  from public, anon, authenticated;
grant execute on function public.analytics_event_counts(timestamptz, timestamptz)
  to service_role;

revoke all on function public.analytics_session_counts(timestamptz, timestamptz)
  from public, anon, authenticated;
grant execute on function public.analytics_session_counts(timestamptz, timestamptz)
  to service_role;

revoke all on function public.analytics_top_paths(timestamptz, timestamptz, integer)
  from public, anon, authenticated;
grant execute on function public.analytics_top_paths(timestamptz, timestamptz, integer)
  to service_role;

commit;
