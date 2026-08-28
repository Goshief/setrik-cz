-- =========================================================
-- 041_product_analytics.sql
-- Additive first-party product analytics for setrik.cz.
-- PREPARE ONLY — do not apply to remote/production without a reviewed rollout.
-- Access model: no anon/authenticated SELECT of the event store.
-- Inserts and admin reads go through server endpoints using service_role.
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

-- Idempotent upgrade path for a database where an earlier draft of this
-- previously unapplied migration was tested.
alter table public.analytics_events add column if not exists event_id text;
update public.analytics_events
set event_id = 'backfill_' || id::text
where event_id is null;
alter table public.analytics_events alter column event_id set not null;
create unique index if not exists idx_analytics_events_event_id
  on public.analytics_events (event_id);

comment on table public.analytics_events is
  'First-party product analytics events. No raw IPs, tokens, cookies, or full user-agents. Retention: keep raw events ~90 days; keep aggregates longer. No automatic delete in this phase.';
comment on table public.analytics_sessions is
  'Lightweight analytics sessions (not auth sessions). Timeout is applied by the client (30 minutes inactivity) and last_activity_at on ingest.';
comment on column public.analytics_events.search_query is
  'Original search string as typed. Do not overwrite; use search_query_normalized for analysis.';
comment on column public.analytics_events.search_query_normalized is
  'Trimmed, lowercased, whitespace-collapsed copy of search_query for aggregation.';

create index if not exists idx_analytics_events_occurred_at
  on public.analytics_events (occurred_at desc);
create index if not exists idx_analytics_events_name_occurred
  on public.analytics_events (event_name, occurred_at desc);
create index if not exists idx_analytics_events_session_occurred
  on public.analytics_events (session_id, occurred_at);
create index if not exists idx_analytics_events_pathname_occurred
  on public.analytics_events (pathname, occurred_at desc);
create index if not exists idx_analytics_events_offer_occurred
  on public.analytics_events (offer_id, occurred_at desc)
  where offer_id is not null;
create index if not exists idx_analytics_events_store_occurred
  on public.analytics_events (store_id, occurred_at desc)
  where store_id is not null;
create index if not exists idx_analytics_events_search_norm
  on public.analytics_events (search_query_normalized, occurred_at desc)
  where search_query_normalized is not null;
create index if not exists idx_analytics_sessions_activity
  on public.analytics_sessions (last_activity_at desc);
create index if not exists idx_analytics_sessions_anonymous
  on public.analytics_sessions (anonymous_id);

alter table public.analytics_events enable row level security;
alter table public.analytics_sessions enable row level security;

revoke all on table public.analytics_events from public, anon, authenticated;
revoke all on table public.analytics_sessions from public, anon, authenticated;
grant all on table public.analytics_events to service_role;
grant all on table public.analytics_sessions to service_role;

-- Time-bounded event name counts for the executive dashboard.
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

revoke all on function public.analytics_event_counts(timestamptz, timestamptz) from public, anon, authenticated;
grant execute on function public.analytics_event_counts(timestamptz, timestamptz) to service_role;

-- Session totals without loading all session rows into a Worker.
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

revoke all on function public.analytics_session_counts(timestamptz, timestamptz)
  from public, anon, authenticated;
grant execute on function public.analytics_session_counts(timestamptz, timestamptz)
  to service_role;

-- Ordered session funnel. Each step must occur at or after the previous step time.
create or replace function public.analytics_funnel_counts(
  p_from timestamptz,
  p_to timestamptz,
  p_steps text[],
  p_store_id text default null,
  p_device_category text default null,
  p_utm_source text default null,
  p_utm_medium text default null,
  p_visitor_type text default null
)
returns table(step_index integer, event_name text, sessions bigint)
language plpgsql
volatile
security definer
set search_path = pg_catalog, public
as $$
declare
  i integer;
  step_name text;
begin
  if p_from is null or p_to is null or p_from >= p_to then
    raise exception 'invalid time range';
  end if;
  if p_steps is null or coalesce(array_length(p_steps, 1), 0) < 1 or coalesce(array_length(p_steps, 1), 0) > 8 then
    raise exception 'invalid funnel steps';
  end if;

  create temporary table tmp_funnel_reached (
    step_index integer not null,
    session_id text not null,
    reached_at timestamptz not null,
    primary key (step_index, session_id)
  ) on commit drop;

  i := 1;
  step_name := p_steps[1];
  insert into tmp_funnel_reached (step_index, session_id, reached_at)
  select 1, e.session_id, min(e.occurred_at)
  from public.analytics_events e
  left join public.analytics_sessions s on s.session_id = e.session_id
  where e.event_name = step_name
    and e.occurred_at >= p_from
    and e.occurred_at < p_to
    and (p_store_id is null or e.store_id = p_store_id)
    and (p_device_category is null or e.device_category = p_device_category)
    and (p_utm_source is null or coalesce(e.utm_source, s.utm_source) = p_utm_source)
    and (p_utm_medium is null or coalesce(e.utm_medium, s.utm_medium) = p_utm_medium)
    and (
      p_visitor_type is null
      or (p_visitor_type = 'new' and coalesce(s.is_returning, false) = false)
      or (p_visitor_type = 'returning' and coalesce(s.is_returning, false) = true)
    )
  group by e.session_id;

  i := 2;
  while i <= coalesce(array_length(p_steps, 1), 0) loop
    step_name := p_steps[i];
    insert into tmp_funnel_reached (step_index, session_id, reached_at)
    select i, prev.session_id, min(e.occurred_at)
    from tmp_funnel_reached prev
    join public.analytics_events e
      on e.session_id = prev.session_id
     and e.event_name = step_name
     and e.occurred_at >= prev.reached_at
     and e.occurred_at < p_to
    left join public.analytics_sessions s on s.session_id = e.session_id
    where prev.step_index = i - 1
      and (p_store_id is null or e.store_id = p_store_id)
      and (p_device_category is null or e.device_category = p_device_category)
      and (p_utm_source is null or coalesce(e.utm_source, s.utm_source) = p_utm_source)
      and (p_utm_medium is null or coalesce(e.utm_medium, s.utm_medium) = p_utm_medium)
    group by prev.session_id;
    i := i + 1;
  end loop;

  return query
  select gs.step_index, p_steps[gs.step_index], count(r.session_id)::bigint
  from generate_series(1, coalesce(array_length(p_steps, 1), 0)) as gs(step_index)
  left join tmp_funnel_reached r on r.step_index = gs.step_index
  group by gs.step_index
  order by gs.step_index;
end;
$$;

revoke all on function public.analytics_funnel_counts(timestamptz, timestamptz, text[], text, text, text, text, text)
  from public, anon, authenticated;
grant execute on function public.analytics_funnel_counts(timestamptz, timestamptz, text[], text, text, text, text, text)
  to service_role;

-- Search query rollup. Original search_query is never overwritten; this uses the normalized copy.
create or replace function public.analytics_search_query_stats(
  p_from timestamptz,
  p_to timestamptz,
  p_limit integer default 50
)
returns table(
  query_normalized text,
  search_count bigint,
  session_count bigint,
  zero_result_count bigint,
  click_count bigint,
  add_to_list_count bigint
)
language sql
stable
security definer
set search_path = pg_catalog, public
as $$
  with bounded as (
    select *
    from public.analytics_events
    where occurred_at >= p_from
      and occurred_at < p_to
      and search_query_normalized is not null
      and length(search_query_normalized) > 0
  )
  select
    b.search_query_normalized as query_normalized,
    count(*) filter (where b.event_name = 'search_performed')::bigint as search_count,
    count(distinct b.session_id) filter (where b.event_name = 'search_performed')::bigint as session_count,
    count(*) filter (where b.event_name = 'search_zero_results')::bigint as zero_result_count,
    count(*) filter (where b.event_name in ('search_result_clicked', 'offer_clicked'))::bigint as click_count,
    count(*) filter (where b.event_name = 'add_to_list')::bigint as add_to_list_count
  from bounded b
  group by b.search_query_normalized
  having count(*) filter (where b.event_name = 'search_performed') > 0
  order by search_count desc, query_normalized asc
  limit greatest(1, least(coalesce(p_limit, 50), 200));
$$;

revoke all on function public.analytics_search_query_stats(timestamptz, timestamptz, integer)
  from public, anon, authenticated;
grant execute on function public.analytics_search_query_stats(timestamptz, timestamptz, integer)
  to service_role;

-- Exact global search totals. These must not be derived by summing a capped
-- top-query result set (and distinct sessions must not be summed per query).
create or replace function public.analytics_search_totals(
  p_from timestamptz,
  p_to timestamptz
)
returns table(
  search_count bigint,
  session_count bigint,
  zero_result_count bigint,
  click_count bigint,
  add_to_list_count bigint
)
language sql
stable
security definer
set search_path = pg_catalog, public
as $$
  select
    count(*) filter (
      where e.event_name = 'search_performed'
    )::bigint,
    count(distinct e.session_id) filter (
      where e.event_name = 'search_performed'
    )::bigint,
    count(*) filter (where e.event_name = 'search_zero_results')::bigint,
    count(*) filter (
      where e.event_name in ('search_result_clicked', 'offer_clicked')
        and e.search_query_normalized is not null
    )::bigint,
    count(*) filter (
      where e.event_name = 'add_to_list'
        and e.search_query_normalized is not null
    )::bigint
  from public.analytics_events e
  where e.occurred_at >= p_from
    and e.occurred_at < p_to;
$$;

revoke all on function public.analytics_search_totals(timestamptz, timestamptz)
  from public, anon, authenticated;
grant execute on function public.analytics_search_totals(timestamptz, timestamptz)
  to service_role;

-- Exit page: last_pathname on analytics sessions whose last activity falls in the window.
-- Browser tab close is not directly observable; this is last recorded activity.
create or replace function public.analytics_exit_pages(
  p_from timestamptz,
  p_to timestamptz,
  p_limit integer default 20
)
returns table(pathname text, sessions bigint)
language sql
stable
security definer
set search_path = pg_catalog, public
as $$
  select
    coalesce(nullif(s.last_pathname, ''), '(unknown)') as pathname,
    count(*)::bigint as sessions
  from public.analytics_sessions s
  where s.last_activity_at >= p_from
    and s.last_activity_at < p_to
  group by 1
  order by sessions desc, pathname asc
  limit greatest(1, least(coalesce(p_limit, 20), 50));
$$;

revoke all on function public.analytics_exit_pages(timestamptz, timestamptz, integer)
  from public, anon, authenticated;
grant execute on function public.analytics_exit_pages(timestamptz, timestamptz, integer)
  to service_role;

commit;
