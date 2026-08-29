# Admin Phase 1 — professional foundation

**FOUNDATION STATUS: PASS**

Local verification on `cursor/admin-phase-1-foundation-6321` (after lint-effect fixes):

| Command | Result |
|---|---|
| `npm run lint` | 0 errors, 11 pre-existing warnings |
| `npm test` | 117 files, 629 tests passed |
| `npm run verify` | lint + typecheck + tests OK |
| `npm run build` | Next.js compile OK; `/admin` and new `/admin/*` routes are dynamic (`ƒ`); `/prihlaseni` static (`○`) |
| `npm run cf:build` | OpenNext worker written; public static assets published |

Production deploy is **not** part of this change set. Live `https://setrik.cz/admin` still follows unmerged `main` until Cloudflare deploy.

**Branch:** `cursor/admin-phase-1-foundation-6321`  
**Primary surface:** existing `/admin` in `Goshief/setrik-cz`. No third admin app. leaflet-review-app was not merged.

This phase turns `/admin` into a scalable shell while preserving working CMS, editorial, image, QA, quarantine, and import pages. Unimplemented modules show **Not configured** or **Coming in a later implementation phase**. No invented KPIs.

---

## Implemented routes

| Route | Kind |
|---|---|
| `/admin` | Live dashboard (counts only; `?sekce=` redirects to `/admin/content`) |
| `/admin/content` | Existing `AdminCmsPanel` embedded in the new shell |
| `/admin/content/*` (banners, notifications, email-templates) | Placeholder |
| `/admin/data/products` `/admin/data/offers` `/admin/data/stores` `/admin/data/categories` | Paginated real tables |
| `/admin/data/prices` | Later phase |
| `/admin/live` `/admin/alerts` | Later phase |
| `/admin/analytics/*` | Later phase / not configured |
| `/admin/growth/*` | Search Console = not configured; others later |
| `/admin/users/*` | Later phase |
| `/admin/operations/*` | Leaflets / jobs / data sources later; Imports/Review/Quarantine keep existing pages |
| `/admin/engineering/system-health` | Real DB/storage ping |
| `/admin/engineering/errors\|performance\|deployments` | Not configured |
| `/admin/administration/admin-users` | Read-only `admin_users` |
| `/admin/administration/audit-log` | Read-only `admin_audit_log` |
| `/admin/administration/roles\|permissions\|feature-flags` | Later phase |
| Existing `/admin/qa`, `/admin/images`, `/admin/last-import`, `/admin/review`, `/admin/quarantine`, editors, duplicate reports | Preserved inside the shell |

`/admin/editor` now redirects to `/admin/content?sekce=nabidky`.

New APIs (all `requireAdminApi`):

- `GET /api/admin/dashboard-metrics`
- `GET /api/admin/command-search`
- `GET /api/admin/data/offers|products|stores|categories`
- `GET /api/admin/admin-users`
- `GET /api/admin/audit-log`

---

## Implemented modules

- Persistent admin shell: sidebar, collapsible groups, mobile overlay, breadcrumbs, page title, Cmd/Ctrl+K command palette, toasts, focus styles, skeletons, empty/error states, confirmation dialog primitive, date-range, reusable table + pagination + sort + URL filters + saved-filter helpers.
- Public chrome (`AppNav` / `SiteFooter`) is hidden on `/admin*` so the shell is full-viewport.
- Working CMS remains at `/admin/content` (`embedded` `AdminCmsPanel`).
- Command palette searches admin routes, CMS content keys, and (when the query is ≥ 2 characters) paginated/limited `offers_visible`, `store_branches`, and categories. Users / errors / alerts are not connected.

---

## Real data sources

| KPI / table | Source |
|---|---|
| Visible offers | `offers_visible` count |
| Raw offers | `offers_raw` count |
| Imports | `imports` count |
| Quarantined offers | `offers_quarantine` count |
| Content drafts / workflow / review / media | existing CMS tables (head counts) |
| Latest imports | `imports` + per-batch counts |
| Recent activity | `content_entry_audit` |
| Products / offers lists | paginated `offers_visible` (no dedicated products table) |
| Stores | paginated `store_branches` |
| Categories | distinct sample from `offers_visible.category` (explicitly labelled as sampled) |
| Admin users | `admin_users` |
| Audit log | `admin_audit_log` |
| System health | ping `content_entries` + Storage `product-types` |

Traffic, users online, conversion, SEO, and marketing cards show **Analytics not configured yet**.

---

## Placeholder / not-configured modules

Analytics (traffic, events, funnels, journeys, search, retention, cohorts, reports), Live, Alerts, Prices explorer, banners, notifications, email templates, Search Console, landing pages, marketing, campaigns, attribution, experiments, end-user users/segments/support/privacy, leaflets ingest UI, jobs, data sources, errors, performance, deployments, roles, permissions, feature flags.

---

## Authorization status

- Authority remains `admin_users` / `is_admin()` via `requireAdminPage` / `requireAdminApi`.
- Cookie presence is still not authorization.
- `src/lib/admin/permissions.ts` is a fail-closed helper for a future RBAC migration. It is not a client-side grant.
- Contract test still requires `requireAdminApi` on every `/api/admin/**` route handler (including the new ones).
- Guard denials now use `{ ok: false, error: { code, message } }` without stack traces. Legacy editor success payloads are unchanged so working CMS clients keep functioning.

---

## Audit status

- Access inserts keep the existing `admin_audit_log` columns (no breaking rewrite).
- Logger prefers the service-role client; cookie fallback is used only if service-role construction fails, and cookie/`cookies()` failures are swallowed.
- `AdminAuditLog.logMutation` records actor, action, entity type/id, before/after inside `details`. Secrets/tokens/passwords are redacted.
- Content POST writes a mutation audit row after successful CMS saves.

---

## Performance status

- `/admin` SSR does **not** call `loadAdminEditorData` / `fetchAllOffersForHome` / `listContentRegistryEntries`.
- Catalog still loads only from `GET /api/admin/editor-data` when a CMS tab needs it.
- Data modules use server-side `limit`/`range` (max page size 50).
- Slow queries log `admin_slow_query` when they exceed 800 ms.
- Service-role loaders stay behind `import "server-only"` and are asserted out of Client Components.

---

## Cloudflare status

`wrangler.jsonc` `run_worker_first` is unchanged: `/admin`, `/admin/*`, `/api/admin`, `/api/admin/*`, `/auth/*`. Public static routes remain asset-first.

---

## Tests

Added/updated:

- Admin shell / IA registry rendering
- Dashboard metric adapter (counts, no full catalog)
- Error response contract + audit sanitization
- Unauthorized dashboard-metrics contract
- `/admin` SSR contract (no catalog)
- Layout shell contract
- Editor redirect to `/admin/content`
- Service-role boundary includes new server loaders
- Guest path coverage for new `/admin/data/*` routes
- Existing `adminApiAuthorizationContract` covers every new route

Recorded locally: **117** test files, **629** tests. Pre-existing lint warnings only.

---

## Known blockers

- Production `https://setrik.cz/admin` still follows **unmerged** baseline + this branch until Cloudflare deploy.
- leaflet-review-app **open-admin** remains a CRITICAL issue in the other repository.
- Authenticated browser E2E of the new shell was not run (no admin session credentials in this environment).
- `admin_audit_log` still has no complete local `CREATE` in `sql/`; reads tolerate column drift.
- Categories list is a **sample** (400 rows), not a SQL `COUNT DISTINCT`.
- Legacy `/api/admin/*` success bodies (editor-data, content, images) are not all wrapped in `{ ok, data }` yet, to avoid breaking working editors.
- Pre-existing lint warnings (hooks exhaustive-deps / unused vars) remain.

---

## Next recommended phase

1. Merge and deploy the production baseline (PR #12) plus this foundation.
2. Confirm anonymous `GET https://setrik.cz/admin` → 307 `/prihlaseni`.
3. **Do not** start analytics/CMS-complete/Search Console until event infrastructure exists.
4. Close leaflet open-admin in `Goshief/leaflet-review-app` before any leaflet write UI in `/admin`.
5. Optional follow-up in setrik-cz: wrap remaining admin APIs in the `{ ok, data }` contract with client updates; add a real `COUNT DISTINCT` for categories if a DB function is approved (`sql/041+` only).

Phase 1 stops here. Complete CMS migration, first-party analytics, funnels, Search Console, marketing attribution, campaigns, cohorts, A/B testing, and AI admin were not implemented.
