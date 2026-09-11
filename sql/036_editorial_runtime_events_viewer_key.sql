-- Permanent fix for expensive PostgREST filtering on payload->>'viewer_key'.
-- Keep viewer_key materialized as a generated column so PostgREST can filter a normal
-- column and PostgreSQL can reliably use a btree index with happened_at ordering.

alter table public.editorial_runtime_events
  add column if not exists viewer_key text
  generated always as (payload->>'viewer_key') stored;

create index if not exists idx_editorial_runtime_events_viewer_key_happened_at
  on public.editorial_runtime_events (viewer_key, happened_at desc)
  where viewer_key is not null;

create index if not exists idx_editorial_runtime_events_viewer_event_happened_at
  on public.editorial_runtime_events (viewer_key, event_type, happened_at desc)
  where viewer_key is not null;

analyze public.editorial_runtime_events;
