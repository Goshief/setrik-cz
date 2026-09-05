-- Database stability hardening applied to production on 2026-09-05.
-- Keep this file idempotent so it can be safely replayed on restored environments.

create index if not exists idx_editorial_runtime_events_viewer_happened_at
  on public.editorial_runtime_events ((payload->>'viewer_key'), happened_at desc)
  where payload ? 'viewer_key';

alter table public.editorial_runtime_events set (
  autovacuum_vacuum_scale_factor = 0.05,
  autovacuum_analyze_scale_factor = 0.02,
  autovacuum_vacuum_threshold = 100,
  autovacuum_analyze_threshold = 100
);

alter table public.business_audit_events set (
  autovacuum_vacuum_scale_factor = 0.05,
  autovacuum_analyze_scale_factor = 0.02,
  autovacuum_vacuum_threshold = 200,
  autovacuum_analyze_threshold = 100
);

alter database postgres set idle_in_transaction_session_timeout = '30s';

create index if not exists basket_recommendation_events_cart_id_idx on public.basket_recommendation_events (cart_id);
create index if not exists confidence_review_queue_audit_id_idx on public.confidence_review_queue (audit_id);
create index if not exists entity_asset_assignments_asset_id_idx on public.entity_asset_assignments (asset_id);
create index if not exists leaflet_item_candidates_approved_offer_id_idx on public.leaflet_item_candidates (approved_offer_id);
create index if not exists leaflet_item_review_audit_candidate_id_idx on public.leaflet_item_review_audit (candidate_id);
create index if not exists offer_price_snapshots_import_id_idx on public.offer_price_snapshots (import_id);
create index if not exists offers_quarantine_import_pipeline_run_id_idx on public.offers_quarantine (import_pipeline_run_id);
create index if not exists offers_raw_import_pipeline_run_id_idx on public.offers_raw (import_pipeline_run_id);
create index if not exists offers_raw_moderated_by_idx on public.offers_raw (moderated_by);
create index if not exists plan_items_cart_item_id_idx on public.plan_items (cart_item_id);
create index if not exists product_images_source_store_product_id_idx on public.product_images (source_store_product_id);
create index if not exists product_match_decisions_store_product_id_idx on public.product_match_decisions (store_product_id);
create index if not exists retailer_invariant_exception_templates_invariant_code_idx on public.retailer_invariant_exception_templates (invariant_code);
create index if not exists watchlist_alert_events_dedup_key_idx on public.watchlist_alert_events (dedup_key);
create index if not exists watchlist_alert_events_watchlist_item_id_idx on public.watchlist_alert_events (watchlist_item_id);
create index if not exists watchlist_dedup_keys_watchlist_item_id_idx on public.watchlist_dedup_keys (watchlist_item_id);
create index if not exists watchlist_tracked_entities_watchlist_item_id_idx on public.watchlist_tracked_entities (watchlist_item_id);

alter policy admin_users_read_own on public.admin_users using ((select auth.uid()) = user_id);
alter policy user_shopping_list_delete_own on public.user_shopping_list using ((select auth.uid()) = user_id);
alter policy user_shopping_list_insert_own on public.user_shopping_list with check ((select auth.uid()) = user_id);
alter policy user_shopping_list_select_own on public.user_shopping_list using ((select auth.uid()) = user_id);
alter policy user_shopping_list_update_own on public.user_shopping_list using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
alter policy "Admin only content_entries" on public.content_entries using (exists (select 1 from public.admin_users a where a.user_id = (select auth.uid()))) with check (exists (select 1 from public.admin_users a where a.user_id = (select auth.uid())));
alter policy "Admin only content_entry_audit" on public.content_entry_audit using (exists (select 1 from public.admin_users a where a.user_id = (select auth.uid()))) with check (exists (select 1 from public.admin_users a where a.user_id = (select auth.uid())));
alter policy "Admin only product_editorial_overrides" on public.product_editorial_overrides using (exists (select 1 from public.admin_users a where a.user_id = (select auth.uid()))) with check (exists (select 1 from public.admin_users a where a.user_id = (select auth.uid())));
alter policy "Admin only product_editorial_audit" on public.product_editorial_audit using (exists (select 1 from public.admin_users a where a.user_id = (select auth.uid()))) with check (exists (select 1 from public.admin_users a where a.user_id = (select auth.uid())));

drop policy if exists business_audit_service_role_all on public.business_audit_events;
create policy business_audit_service_role_all
  on public.business_audit_events
  for all to service_role
  using (true)
  with check (true);

-- Backward-compatible read views for older application code. They are intentionally
-- service-role-only and use the current canonical cart/watchlist tables.
create or replace view public.shopping_list_items
with (security_invoker = true)
as
select
  ci.id,
  c.session_id,
  ci.raw_query,
  ci.created_at
from public.cart_items ci
join public.carts c on c.id = ci.cart_id;

revoke all on public.shopping_list_items from public, anon, authenticated;
grant select on public.shopping_list_items to service_role;

create or replace view public.user_watchlist
with (security_invoker = true)
as
select
  wi.user_id,
  coalesce(
    nullif(wi.baseline_offer_id, ''),
    nullif(wi.tracked_entity->>'offer_id', ''),
    nullif(wi.tracked_entity->>'offerId', ''),
    nullif(wi.tracked_entity->>'id', '')
  ) as product_key
from public.watchlist_items wi
where not wi.muted;

revoke all on public.user_watchlist from public, anon, authenticated;
grant select on public.user_watchlist to service_role;
