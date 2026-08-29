# Leaflet ↔ Šetřík `/admin` integration boundaries

**Status:** Phase 1 architecture note. No cross-app merge. No destructive writes from setrik-cz into leaflet pipelines.  
**Primary admin:** existing `/admin` in `Goshief/setrik-cz`.  
**Specialized ingest:** `Goshief/leaflet-review-app` (Letáky Admin).  
**Shared database:** Supabase project **Setrik**.

This document does not authorize a third administration app and does not move unified admin into leaflet-review-app.

---

## Shared tables (source of truth)

| Data | Source of truth | Who writes today | Safe `/admin` read |
|---|---|---|---|
| Public catalog | `offers_visible` | Derived from import/review pipeline | Count + paginated lists |
| Raw offers | `offers_raw` (`id` **BIGINT**) | leaflet commit + setrik import helpers | Counts, last-import, existing QA pages |
| Quarantine | `offers_quarantine` (`id` **BIGINT**) | leaflet + setrik import quarantine | Existing `/admin/quarantine` |
| Import batches | `imports` (`id` **UUID**) | leaflet fetch/commit, setrik import scripts | `/admin/last-import` |
| CMS copy | `content_entries` / `content_entry_audit` | **setrik-cz `/admin` only** | Content module |
| Editorial / image overrides | `product_editorial_overrides`, `offer_image_overrides`, related | **setrik-cz `/admin` only** | Existing editors |
| Store branches | `store_branches` | Operational DB (not leaflet UI) | `/admin/data/stores` |
| Admin access | `admin_users`, `is_admin()` | setrik-cz guard | `/admin/administration/admin-users` |
| Leaflet storage | buckets `leaflet-pdfs`, `leaflet-intake` | leaflet-review-app | Not in `/admin` this phase |
| Leaflet-only tables | `leaflet_*` | leaflet-review-app | Not in `/admin` this phase |

Live ID contract: never apply leaflet SQL `20250324120000_leaflet_admin.sql` to production. Do not re-apply `sql/001`.

---

## Workflows that remain in leaflet-review-app

- PDF / intake upload
- OCR / extract / parser experiments
- Review UI that commits into `offers_raw`
- Vercel retailer-fetch crons (`fetch-*-leaflet`)
- Product-type generation requests owned by that app
- Overnight notification sender, if still hosted there

These stay specialized until leaflet authentication is no longer synthetic **open-admin**.

---

## Read-only summaries that `/admin` may show now

Phase 1 surfaces **counts and existing setrik-cz operational pages** only:

- Dashboard KPIs from `offers_visible`, `offers_raw`, `imports`, `offers_quarantine`
- Latest import batches (`getRecentImportsWithCounts`)
- Existing `/admin/last-import`, `/admin/quarantine`, `/admin/review`, `/admin/qa`
- Operations → Leaflets is a **placeholder** pointing here

No setrik-cz route in this phase starts OCR, deletes `offers_raw`, or commits leaflet batches.

---

## Later migration path (capabilities, not a database copy)

1. Close leaflet **open-admin** in that repository. Guards must call the same `is_admin()` / `admin_users` as setrik-cz. Fail closed. Keep `CRON_SECRET` for crons only.
2. Inventory leaflet APIs; gate or remove destructive `test-*` helpers.
3. Prove commit still inserts **bigint** `offers_raw.id`.
4. Add read-only job-health timestamps to `/admin/operations/jobs` (last cron success).
5. Optionally port review/quarantine **UI** into setrik-cz `/admin/*` + `/api/admin/*` with `requireAdminApi`.
6. Dual-run leaflet crons + new admin routes. Cut leaflet write traffic only after soak.
7. Do not delete the leaflet repo while it owns morning retailer fetches.

---

## Elimination plan for synthetic open-admin authentication

leaflet-review-app currently returns a fake actor `{ userId: "open-admin", role: "admin" }`. That must never be copied into setrik-cz.

Plan (leaflet repo, not this change set):

1. Map every `app/api/**` route against its access matrix.
2. Restore operator/admin guards against `admin_users` / `is_admin()`.
3. Keep cron routes on `CRON_SECRET` only.
4. Remove open-admin as a stand-in for humans or crons.
5. Only after writes are `admin_users`-gated may `/admin` deep-link those screens.

Until then, Operations → Leaflets remains **Coming in a later implementation phase**.
