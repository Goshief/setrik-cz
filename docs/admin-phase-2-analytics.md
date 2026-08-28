# Admin Phase 2 — first-party product analytics

**IMPLEMENTATION STATUS: PASS (local)**
**PRODUCTION DATA STATUS: NOT CONFIGURED until `sql/041_product_analytics.sql` is reviewed and applied.**

Verification commands are rerun for every Phase 2 change; the final PR report
records the exact current results.

| Command | Result |
|---|---|
| `npm run lint` | PASS — 0 errors, 11 pre-existing warnings |
| `npm test` | PASS — 120 files, 639 tests |
| `npm run verify` | PASS — lint, typecheck, tests |
| `npm run build` | PASS — analytics pages and intake route are dynamic |
| `npm run cf:build` | PASS — OpenNext Worker and public static assets built |

This phase continues the existing `/admin` in setrik-cz. It does not create a
third admin app and does not move administration into leaflet-review-app.

## Implemented

- First-party event intake: `POST /api/runtime-events`
- Additive, service-role-only schema: `analytics_events`,
  `analytics_sessions`, indexes, and bounded aggregation RPCs
- Public instrumentation for page views, search, filters, offer
  impressions/views/clicks, shopping-list lifecycle, shopping plans,
  registration/login, navigation, location changes, pagination, and safe
  client error sightings
- Executive product metrics on `/admin`, loaded progressively after operational
  metrics, with date range and previous-period comparisons
- `/admin/live` with visible 15-second polling
- `/admin/analytics/traffic`
- `/admin/analytics/events` with date/event/path/session/auth/store/category/
  offer/query filters, server pagination, event detail, and safe capped CSV
- `/admin/analytics/funnels` with predefined ordered funnels, store/device/
  source/medium/new-returning segmentation, entered/continued/exited/rates,
  exit pages, and page/device/source/store/category breakdowns
- `/admin/analytics/journeys` with session/date/auth/event/outcome filters,
  ordered timelines, duration, landing/last page, source, and conversion flags
- `/admin/analytics/search` with top/trending/no-result/high/low CTR queries,
  query CTR/add-to-list rates, result-count distribution, and deterministically
  attributed top offers/stores
- Retention, Cohorts, and Reports remain explicit later-phase placeholders

All admin loaders are server-only. Every `/api/admin/analytics/**` endpoint
uses `requireAdminApi` and the centralized `admin.analytics.read` permission
hook; `admin_users` / `is_admin()` remains the actual authority.

## Data sources

Only `analytics_events` and `analytics_sessions` are used for analytics
metrics. Empty or missing tables render `Analytics not configured`; no demo
events or invented KPI values are used.

`offers_visible`, import tables, and CMS metrics remain separate operational
sources on the Phase 1 dashboard.

## Event contract

The human-readable taxonomy is `docs/analytics-event-taxonomy.md`; the
executable canonical allowlist is `src/lib/analytics/taxonomy.ts`. Legacy names
are accepted only through an allowlisted mapping and stored under canonical
names.

The intake endpoint:

- requires same-origin/same-site JSON requests
- caps request bodies at 64 KiB and batches at 25 events
- rejects unknown event names and mixed-session batches
- clamps client timestamps to ±10 minutes from server time
- applies a best-effort per-network + anonymous-id rate limit
- derives authenticated user id from the server cookie session, never payload
- strips sensitive property keys
- redacts likely e-mail addresses and phone numbers from free-form search text
- stores device/browser families rather than a full user agent
- does not persist raw IP addresses
- respects browser Do Not Track and Global Privacy Control

Raw-event retention is documented as approximately 90 days, but automatic
deletion is intentionally not included in this phase. Operations must add a
reviewed retention job before declaring the system fully production-operated.

## Performance

- `/api/runtime-events` is Worker-first in `wrangler.jsonc`.
- Browser events are batched (maximum 20 per request) and sent after a short
  delay or on page hide.
- Offer impressions use `IntersectionObserver`; mutations inspect only newly
  inserted subtrees rather than rescanning the full document.
- Admin lists are paginated/capped.
- Dashboard aggregations use SQL RPCs; compatibility fallbacks are bounded.
- CSV export is capped at 5,000 rows.

## Rollout boundary

This agent did **not** apply SQL to Supabase or deploy Cloudflare. Rollout:

1. Review `sql/041_product_analytics.sql`, especially privacy and retention.
2. Apply it through the approved Supabase migration path.
3. Deploy the Worker after CI passes.
4. Verify `/api/runtime-events` accepts a real event and the tables contain it.
5. Verify anonymous users cannot select either analytics table.
6. Verify an `admin_users` session can open each analytics route.
7. Monitor intake volume, 429s, Worker latency, and table growth.

Until step 2, the application degrades safely: intake reports
`configured: false` and admin pages show `Analytics not configured`.

## Known limits

- Rate limiting is isolate-local best effort. A Cloudflare distributed rate
  limiting binding is recommended before high-volume rollout.
- Persistent anonymous IDs are pseudonymous data. Legal basis, disclosure, and
  any required consent experience must be reviewed for the production Czech/EU
  audience before enabling collection.
- Returning-visitor classification uses a browser-local marker and is not a
  cross-device identity.
- Exit page means last recorded page/activity, not a guaranteed browser close.
- Search-to-add attribution is available only when the add event carries the
  relevant search context; no probabilistic attribution is invented.
- Authenticated browser E2E requires real admin credentials and was not run in
  this environment.
