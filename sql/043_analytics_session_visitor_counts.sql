-- =========================================================
-- 043_analytics_session_visitor_counts.sql
-- Count distinct anonymous visitors for new/returning KPIs.
-- 042 counted sessions, so one visitor with many sessions inflated the numbers.
-- CREATE OR REPLACE of analytics_session_counts only; do not rewrite 042.
-- =========================================================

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
    count(distinct s.anonymous_id) filter (where s.is_returning = false)::bigint,
    count(distinct s.anonymous_id) filter (where s.is_returning = true)::bigint
  from public.analytics_sessions s
  where s.started_at >= p_from
    and s.started_at < p_to;
$$;

revoke all on function public.analytics_session_counts(timestamptz, timestamptz)
  from public, anon, authenticated;
grant execute on function public.analytics_session_counts(timestamptz, timestamptz)
  to service_role;
