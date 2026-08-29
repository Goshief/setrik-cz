# Šetřík Admin implementation roadmap

**Status:** Phase 1 foundation is implemented on `cursor/admin-phase-1-foundation-6321` **after** the verified production baseline. The live `/admin` stall on setrik.cz remains until the baseline (and this shell) are merged and deployed. Do not treat unmerged branches as production.  

**Phase 2 update:** first-party analytics intake and real-data admin readers are
implemented on `cursor/admin-phase-2-analytics-6321`; see
`docs/admin-phase-2-analytics.md`. Collection remains **not configured** until
the additive `sql/041_product_analytics.sql` migration is reviewed and applied.
**Primary surface:** existing `/admin` in **`Goshief/setrik-cz`**.  
**Specialized system:** `Goshief/leaflet-review-app` (Letáky Admin) stays a separate ingest/OCR/review/cron app until its auth hole is closed and its write pipeline is proven behind `admin_users`.  
**Forbidden:** a third admin application; moving the unified admin into leaflet-review-app; copying leaflet’s synthetic `open-admin` actor into setrik-cz; duplicating Supabase; rewriting applied `sql/` files.

This roadmap replaces earlier “build a new admin product” sketches. It follows the architecture in `docs/admin-architecture-audit.md` (Verified Production Baseline).

---

## Why `/admin` in setrik-cz is primary

1. It already sits on the production domain, the production Worker, and the real authorization path (`requireAdminPage` / `requireAdminApi` → `is_admin()` / `admin_users`).
2. Editorial, CMS, image overrides, and the public catalog contract already live in this repository. A second admin origin would need cookie SSO (audit R24) and would drift from `offers_visible`.
3. leaflet-review-app currently **disables** authentication (`open-admin`). Building a “unified admin shell” there would put CMS, analytics, and user data behind a fail-open gate. That is unsafe.
4. Nothing in the audit showed setrik-cz `/admin` to be impractical once the Worker CPU stall is fixed (middleware guest 307 + no full-catalog SSR + worker-first `/admin*` `/api/admin*` `/auth/*`).

leaflet-review-app remains valuable as the **import backend**. It is not the future home of Šetřík administration.

---

## Current split (do not collapse in one step)

```
setrik.cz /admin          leaflet-review-app (:3001 / Vercel)
─────────────────         ──────────────────────────────────
CMS content_entries       PDF intake, OCR, extract
product/image overrides   review UI, commit to offers_raw
QA / quarantine browser   Vercel crons (Lidl, Kaufland, …)
duplicates / identity     leaflet_* tables, leaflet-pdfs
homepage ranking preview  product-type generation requests
real admin_users gate     open-admin (CRITICAL) + CRON_SECRET
```

Shared database: Supabase project **Setrik**. Shared write tables: `imports`, `offers_raw`, `offers_quarantine`, `product_type_generation_requests`, Storage bucket `product-types`.  
Public site reads **`offers_visible`**. Do not invent a second catalog.

---

## Phase A — production baseline (this work)

Done on `cursor/stabilize-production-baseline-6321` when verification is green:

- Fix pre-existing test/build failures without changing public carousel/nav behavior.
- Land the PR #10 admin reachability fix on current `main`.
- Canonical `npm run verify`.
- Document leaflet ownership and open-admin as a **security migration**, not a UI project.

**Stop here until merged.** Do not start dashboards, CMS expansion, SEO, marketing, new nav, AI, A/B, or flags.

**Deploy gate (human):** Cloudflare deploy of this branch. Until then production `GET /admin` remains 200 + `Načítání`.

---

## Phase B — close leaflet open-admin (other repository)

This is a security project on `Goshief/leaflet-review-app`. It is **not** “move admin into leaflet.”

1. Map every `app/api/**` route. Audit found ~48 routes missing from `lib/auth/access-matrix.ts`.
2. Restore `requireOperatorApi` / `requireAdminApi` to call the **same** `is_admin()` / `admin_users` as setrik-cz. Fail closed. No parallel role table.
3. Keep `CRON_SECRET` for Vercel cron fetch/notification routes only.
4. Gate or remove `/api/leaflet-monitor/test-*` helpers that delete `offers_raw` / `imports`.
5. Prove commit still inserts **bigint** `offers_raw.id` (omit id / identity). Never apply leaflet UUID SQL to production.
6. Only then consider showing leaflet screens inside setrik `/admin` via authenticated links or later route ports.

Until Phase B, leaflet stays a **restricted backend workflow**, not a public administration product.

---

## Phase C — absorb leaflet *capabilities* into primary `/admin`

Port features, not databases. Same Supabase project. New setrik-cz routes under `/admin/*` and `/api/admin/*`, all `requireAdminApi`.

| Later in setrik `/admin` | Stay in leaflet (or a job runner) for now |
|---|---|
| Last import / batch status | Retailer fetch crons (`fetch-*-leaflet`) |
| Quarantine queue UI | PDF storage (`leaflet-pdfs`, `leaflet-intake`) |
| Review decisions that already have setrik APIs | OCR/Tesseract/pdfjs pipeline |
| Job health / cron last-success timestamps (read-only) | Parser experiments under ignored `parser/` |
| Commit audit trail (once leaflet writes are `admin_users`-gated) | Overnight notification sender |

Rules:

- Do not dual-write a second `offers_raw` schema.
- Additive SQL only (`sql/041_…` onward). Never rebuild `sql/001`.
- Dual-run leaflet Vercel + new admin routes during soak. Public `offers_visible` must not notice.
- Cut leaflet write traffic only after production soak (audit Phase 5). Do not delete the leaflet repo while it owns morning crons.

---

## Phase D — expand the existing `/admin` modules (only after A+B)

When implementing later, extend **`AdminCmsPanel` and existing `/admin/*` pages`**, using existing `content_entries` / editorial APIs. Do not stand up a new Next app.

Suggested order (each is a separate, gated change set):

1. **CMS completion on current keys** — incremental migration of hardcoded copy with source fallback; no one-shot replacement of the public site.
2. **Operations views** — imports, quarantine, leaflet job status (read-only first).
3. **First-party analytics** — only after a real `/api/runtime-events` (or equivalent) exists. No placeholder metrics.
4. **SEO / growth** — only on real `content_entries` SEO fields and real events. Search Console remains “not configured” until authenticated.
5. **RBAC finer than `is_admin()`** — only with a migration plan that does not invent client-side roles.

Out of scope until explicitly requested again: global command palette, new IA, A/B tests, feature flags, AI copy.

---

## Non-negotiables

- Authentication is not authorization. Cookies get you a user; `is_admin()` / `admin_users` get you admin.
- Never put `SUPABASE_SERVICE_ROLE_KEY` in `NEXT_PUBLIC_*` or Client Components.
- Never enable `ALLOW_DEV_ADMIN_BYPASS` on the Worker.
- Never use a mock catalog to “demo” admin.
- Never apply leaflet UUID migrations or re-apply `sql/022` to production.
- Public homepage stays Cloudflare Static Assets. Admin is Worker-first. Do not invert that.

---

## Immediate next action after this PR

1. Merge this baseline to `main`.
2. Let CI `cf:build` + wrangler deploy run (existing workflow). Do not deploy from an unverified agent.
3. Confirm production: anonymous `GET https://setrik.cz/admin` → **307** `/prihlaseni?next=/admin`.
4. Confirm an `admin_users` session can open `/admin` without catalog SSR, then load `/api/admin/editor-data`.
5. Only then start Phase B (leaflet auth) or a single Phase D CMS change set — not both, and not a new app.
