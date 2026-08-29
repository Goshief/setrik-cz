# Šetřík Admin architecture and dependency audit

**Status:** original audit plus a **Verified Production Baseline** for `Goshief/setrik-cz`. This change set still does not implement unified admin modules, migrate data, rewrite SQL, or deploy production.  
**Scope:** production public application `Goshief/setrik-cz` (setrik.cz), existing admin/import app `Goshief/leaflet-review-app`, shared Supabase project **Setrik** (`qeemacnpokbklmmyidet`).  
**Inspected SHAs:**

| Repository | HEAD | Notes |
|---|---|---|
| `Goshief/setrik-cz` `origin/main` | `4811150` (2026-08-28) | Branch base (`test(akce): align contract with paginated public loader`). |
| `Goshief/setrik-cz` this branch | `cursor/stabilize-production-baseline-6321` | Stabilization + PR #10 admin Worker fix on current main. |
| `Goshief/leaflet-review-app` | `6978cb5` (`main`, 2026-08-23) | Read-only. Not deployed with this repository. Not merged. |

**Rules observed:** no unified-admin implementation, no UI redesign, no destructive database changes, no production deploy. No weakening of RLS. No client-side `SUPABASE_SERVICE_ROLE_KEY`. No mock/demo catalog as a substitute for production tables.

**Related in-flight work:** PR #10 (`cursor/fix-admin-nextjs-worker-6321`) is the operational Worker-CPU / `/admin` stall fix; its intended behavior is included here. PR #11 remains the docs-only audit of older `main`. §§1–11 below still describe `main` at the original audit SHA; **Verified Production Baseline** records what is true after stabilization.

**How schema was derived:** application `.from()` / `.rpc()` / Storage calls, `src/lib/offerId.ts`, numbered files under `sql/`, `docs/database-schema-reproducibility.md` (read-only production introspection 2026-08-11), and leaflet runtime SQL. Local `sql/` is **not** a rebuildable baseline. Production had ~99 public relations and 36 timestamped remote migrations as of that introspection.

---

## Verified Production Baseline

Recorded 2026-08-28 on branch `cursor/stabilize-production-baseline-6321`, based on `origin/main` `4811150`. **No production deploy was performed.** Live `https://setrik.cz/admin` still behaves as pre-fix `main` until this branch is merged and Cloudflare deploy runs.

### Final architecture (setrik-cz)

The primary Šetřík administration surface is **existing `/admin` inside `Goshief/setrik-cz`**. There is no third admin application. leaflet-review-app remains the specialized leaflet/import/review/cron system.

| Path | After this baseline |
|---|---|
| Anonymous `GET /admin` | Middleware 307 → `/prihlaseni?next=/admin` (no session cookie). Does not enter the dynamic admin RSC tree. |
| Authenticated non-admin | `requireAdminPage` → `/prihlaseni?error=forbidden`; `requireAdminApi` → **403**. Cookie presence is not authorization. |
| Authenticated admin | Cookie session → `is_admin()` RPC → `admin_users` via service-role → optional `ADMIN_EMAIL_ALLOWLIST`. `/admin` SSR loads CMS dashboard + content registry only. |
| Offer catalog in admin | **Not** SSR’d on the initial `/admin` document. Client loads `GET /api/admin/editor-data` after `requireAdminApi`. |
| `/admin/editor` | Redirects to `/admin?sekce=nabidky` (optional `offerId`). |
| Cloudflare / OpenNext | `wrangler.jsonc` `run_worker_first`: `/admin`, `/admin/*`, `/api/admin`, `/api/admin/*`, `/auth/*`. Public prerendered HTML stays asset-first. |
| Service role | `src/lib/supabaseAdmin.ts` + `SUPABASE_SERVICE_ROLE_KEY` server-only. Client catalog hook imports `src/lib/adminEditorData.ts` (DTO + empty payload), not `loadAdminEditorData.ts` (`import "server-only"`). |

Authorization source of truth is unchanged: cookie session → `getServerUserSafe` → `rpc("is_admin")` → service-role `admin_users`. `ALLOW_DEV_ADMIN_BYPASS` remains wrangler `false`.

### Test / build problem judgments (A vs B)

Each failure was classified against current production behavior. Tests were not blindly weakened.

| Failure | Judgment | Action |
|---|---|---|
| `HomeOfferCarousel.test.ts` imported non-exported `HomeFeedOffer` | **B** — obsolete type. Production carousel takes `OfferRow[]`. | Fixture rewritten to `OfferRow` with live price/pack fields. Canonical href includes pack (`/nabidky/test-produkt-500-g-lidl-1`). CTA copy **kept** (`Přidat do košíku`, `Zobrazit akci`, `V seznamu`) because `HomeOfferCarousel.tsx` still passes those labels. |
| Shopping mock used `addItem` / `hasItem` | **B** — obsolete `useShoppingList` API. Production uses `addProductFromOffer` + `entries`. | Mock updated. Implementation not reverted. |
| Debug assertion `showDebugBadge` | **B** — `OfferCardImageWithFallback` has no such prop. Production shows text **Má obrázek** when `showImageDebug` is set. | Assertion updated to the visible badge. |
| Vitest `@vitest-environment jsdom` without `jsdom` package | **A** — tooling gap. The test correctly needs a DOM; CI crashed `Cannot find package 'jsdom'` after 597 passing tests. | Added `jsdom` as a real devDependency. |
| `akcePageContract` expected `filterPublicOffers` / `offerDetailHref` | **B** — already fixed on `origin/main` `4811150`. Page uses `loadAkceOffersPage` + `HomeOfferCarousel`. | No further change. |
| Navigation contracts (`AppNav`, public header) | **B** — already aligned on `origin/main` (`c0724e5` and neighbors). | No further change. |
| Missing `npm run verify` | **A** — setrik-cz had `verify:classify` only. | Added `scripts/verify.mjs`: eslint → tsc → vitest, **no recursive npm scripts**. Contract tests run inside vitest. |

### Command results (this branch)

| Command | Exit | Exact result |
|---|---|---|
| `npm install` | 0 | Added `jsdom@26.1.0`, `server-only@0.0.1`, and jsdom’s transitive packages. |
| `npm run lint` | 0 | **0 errors**, **11 warnings** (pre-existing hooks exhaustive-deps / unused vars). None introduced here. |
| `npm test` | 0 | **112** files passed, **618** tests passed. |
| `npm run verify` | 0 | lint + typecheck + tests in that order. Same 112 / 618. |
| `npm run build` | 0 | Next.js 16.3.1 webpack compile + `tsc` during build succeeded. `/api/admin/editor-data` is in the route table. `/admin` is dynamic (`ƒ`). `/prihlaseni` is static (`○`). |
| `npm run cf:build` | 0 | OpenNext Cloudflare worker written to `.open-next/worker.js`. Static assets published for `index`, `prihlaseni`, `slevy`, `poloha`, `zrnka`, `podminky`, `api/health`. |

Typecheck is executed both as `tsc --noEmit --incremental false` inside `verify` and again during `next build`. Both passed.

### Live checks executed

| Check | Result |
|---|---|
| Local anonymous `GET /admin` | **307** `location: /prihlaseni?next=%2Fadmin` |
| Local `GET /admin/qa`, `/admin/editor` | **307** to `/prihlaseni?next=…` |
| Local `GET /api/admin/editor-data` (no cookie) | **401** `{"error":"Unauthorized"}` — catalog loader not reached |
| Local `GET /api/admin/check` | **401** |
| Local `POST /api/admin/content` | **401** |
| Local invalid session cookie on `/admin` | Middleware does **not** bounce (cookie present). RSC payload contains `NEXT_REDIRECT` + `prihlaseni`. Catalog copy `Načítám katalog nabídek` **absent**. |
| Local `GET /prihlaseni?next=/admin` | **200**, login UI (`Přihlášení`, `Heslo`) |
| Local `GET /auth/callback` (no code) | **307** `/prihlaseni?error=auth` |
| `.next/static` scan for `SERVICE_ROLE` / `service_role` | **no matches** |
| Production `GET https://setrik.cz/admin` | Still **200** + streamed `Načítání` / `Administrace` — **not this branch**. |
| `offers_visible` REST (`select=id&limit=1`) with publishable key | **HTTP 200**, `[{"id":53}]` |
| Build-time public catalog read | `[setrik-supabase] init ok host=qeemacnpokbklmmyidet.supabase.co`, `rows_loaded=200` from `offers_visible` |

Not executed (no admin session credentials in this environment): real authenticated admin document render, and a live `admin_users`-negative user 403. Those paths are covered by unit/contract tests, not by a logged-in browser session.

### Leaflet vs setrik-cz (do not merge)

| | setrik-cz `/admin` (primary) | leaflet-review-app (specialized, keep separate) |
|---|---|---|
| Owns | CMS `content_entries`, editorial/image overrides, QA, quarantine **browser**, last-import, duplicates, offer identity, homepage ranking preview, product editor | PDF/intake upload, OCR/extract, review/commit, Vercel retailer-fetch crons, `leaflet_*` tables, buckets `leaflet-pdfs` / `leaflet-intake` |
| Auth | Real cookies + `is_admin()` / `admin_users` | **Synthetic `open-admin`** — `lib/auth/guards.ts` always returns `{ userId: "open-admin", role: "admin" }`. Crons still use `CRON_SECRET`. |
| Writes | Overrides, CMS, image overrides, identity tables, Storage `product-types` | `imports`, `offers_raw`, `offers_quarantine`, `product_type_generation_requests`, leaflet storage |
| Must not write | Leaflet must not write `content_entries`, `product_editorial_overrides`, `offer_image_overrides`, `admin_users` | setrik-cz must not take over Vercel fetch crons until a soak replacement exists |
| Eventually in `/admin` | Intake status, last-import, quarantine review **UI**, job health, commit audit — as **routes in this repo**, same DB, `requireAdminApi` | Keep as a backend workflow: OCR pipeline, retailer fetch crons, PDF storage, parser experiments |
| Never copy | — | **open-admin**. Treating leaflet as the future unified admin would import a critical auth hole. |

**open-admin migration plan (security, not a merge):**

1. Inventory every leaflet API against `lib/auth/access-matrix.ts` (audit: ~48 routes unlisted).
2. Re-enable real guards that call the same `is_admin()` / `admin_users` as setrik-cz. Fail closed. Do not add a second role table.
3. Keep `CRON_SECRET` for Vercel cron routes; never use open-admin as a cron stand-in.
4. Remove or auth-gate `/api/leaflet-monitor/test-*` destructive helpers before any public exposure.
5. Only after leaflet writes are `admin_users`-gated, optionally deep-link those screens from setrik `/admin`. Same Supabase project; no database copy.

Live ID contract remains: `imports.id` UUID, `offers_raw.id` / `offers_quarantine.id` BIGINT. Leaflet SQL `20250324120000_leaflet_admin.sql` must never be applied to Setrik production.

### Issue register

#### Pre-existing (not introduced here)

| Sev | Issue |
|---|---|
| CRITICAL | leaflet-review-app **open-admin** + service role (other repository). |
| CRITICAL if applied | Leaflet UUID `offers_raw` migration; re-applying `sql/022` anon SELECT ALL on raw/import/quarantine. |
| HIGH | 63 production tables with RLS disabled (2026-08-11 introspection). Do not blanket-enable. |
| HIGH | `sql/001` / `sql/013` ≠ live schema. |
| HIGH | Catalog freshness owned by leaflet Vercel crons. |
| HIGH if true in prod | `ALLOW_DEV_ADMIN_BYPASS` (currently wrangler `false`). |
| HIGH if reachable | Leaflet test routes that delete `offers_raw` / `imports`. |
| MEDIUM | `IMPORT_SECRET` bypasses `admin_users` for `POST /api/import`. |
| MEDIUM | `admin_audit_log` insert via cookie client (RLS may deny). |
| MEDIUM | `ADMIN_EMAIL_ALLOWLIST` second allowlist. |
| MEDIUM | Static `/api/health` asset reports `supabase: "not_checked"`. |
| MEDIUM | Missing `/api/runtime-events` handler. |
| MEDIUM | No Playwright e2e for admin login. |
| MEDIUM | Local/CI `next build` logs `[content] Supabase unavailable` because `SUPABASE_SERVICE_ROLE_KEY` is absent in this environment; public `offers_visible` still reads. |
| LOW | 11 ESLint warnings. |
| LOW | Next.js 16 warning: `middleware` file convention deprecated in favor of `proxy`. |
| LOW | npm audit advisories present on install (not remediated in this pass). |
| LOW | `POST /api/admin/offer-override` featured-placement validation can 500 (called out in PR #10; not in this baseline). |

#### Introduced by PR #10 (and carried here)

| Sev | Issue | Disposition |
|---|---|---|
| HIGH | Client hook `useAdminEditorData` imported **values** from `loadAdminEditorData.ts`, which pulls the service-role module graph into the admin client bundle graph. Secret values are not `NEXT_PUBLIC_*`, but the import was unsafe. | **Fixed here:** DTOs + `emptyAdminEditorData()` live in `src/lib/adminEditorData.ts`. Loader is `import "server-only"`. Boundary test forbids client imports of `supabaseAdmin` / `loadAdminEditorData` / `getSupabaseAdmin`. |
| — | Middleware guest 307, worker-first admin/auth routes, deferred catalog | **Intended fix.** Kept. |

#### Introduced by this stabilization

| Sev | Issue |
|---|---|
| LOW | `package-lock.json` regenerated by current npm while adding `jsdom` / `server-only` (indent/format churn plus new packages). |
| LOW | Vitest aliases `server-only` to `src/test-server-only-stub.ts` so Node tests can import server modules. Production Next still uses the real `server-only` package. |

No new CRITICAL issues were introduced. This branch is **not a production deploy**. Repository verification **passed**.

---

## 1. Current architecture

### 1.1 Two Next.js applications, one Supabase project

Šetřík is a **two-app, one-database** ecosystem. Both apps use Next.js App Router against the same Supabase project. They are **not** one admin product.

```
                    ┌─────────────────────────────────────┐
                    │  Supabase project Setrik            │
                    │  Postgres + Auth + Storage          │
                    │  RLS + SECURITY DEFINER RPCs        │
                    └──────────────┬──────────────────────┘
           service-role / anon     │     service-role / anon
           ┌───────────────────────┴──────────────────────┐
           │                                              │
┌──────────▼──────────┐                      ┌────────────▼────────────┐
│ setrik-cz           │                      │ leaflet-review-app      │
│ Next.js 16.3.1      │                      │ Next.js 16.3.0          │
│ React 19.2.3        │                      │ React 19.2.4            │
│ Node 22             │                      │                         │
│ Public catalog +    │                      │ Leaflet intake / OCR /  │
│ CMS / editorial     │                      │ review / commit         │
│ admin under /admin  │                      │                         │
│ Deploy: Cloudflare  │                      │ Deploy: Vercel primary  │
│ Worker (OpenNext)   │                      │ (OpenNext also present) │
│ Domain: setrik.cz   │                      │ Local port: 3001        │
│ Local port: 3000    │                      │                         │
└─────────────────────┘                      └─────────────────────────┘
```

The ignored `parser/` tree inside `setrik-cz` is **not** the deployed leaflet admin. The live leaflet admin is `Goshief/leaflet-review-app`.

### 1.2 setrik-cz stack (this repository)

| Layer | Fact |
|---|---|
| Framework | Next.js **16.3.1** (lockfile), App Router only (`src/app/`). No `pages/` router. |
| React | **19.2.3** |
| Node | **22** (`package.json` `engines`) |
| Auth SDK | `@supabase/ssr` ^0.6.1, `@supabase/supabase-js` ^2.99.2 |
| Styling | Tailwind **3.4** (`tailwind.config.ts`) |
| Tests | Vitest 3.x, `src/**/*.test.ts` only |
| Package manager | npm lockfile |
| `output` | not set to `standalone` in `next.config.ts` |
| Images | Next image optimizer not specially disabled in `next.config.ts`; product images are Storage URLs |

There are **no Next.js Server Actions** (`"use server"` does not appear). Mutations go through Route Handlers under `src/app/api/`.

Admin layout (`src/app/admin/layout.tsx`) sets `dynamic = "force-dynamic"`, `runtime = "nodejs"`, and noindex metadata.

### 1.3 leaflet-review-app stack (separate repository)

| Layer | Fact |
|---|---|
| Framework | Next.js **16.3.0**, App Router (`app/` at repo root) |
| React | **19.2.4** |
| Auth SDK | `@supabase/ssr` 0.9.0 |
| OpenNext | `@opennextjs/cloudflare` ^1.20.1 present; Vercel remains the cron host (`vercel.json`) |
| OCR / PDF | `tesseract.js`, `pdfjs-dist`, `pg` |
| Analytics | `@vercel/analytics`, `@vercel/speed-insights` |
| Tests | Node strip-types scripts + Playwright e2e; `npm run verify` exists here |

Leaflet authentication is **disabled at runtime.** `lib/auth/guards.ts` `requireOperatorApi` / `requireAdminApi` always return a synthetic `open-admin` actor. Comments state this is intentional. Cron routes still expect `CRON_SECRET` independently.

### 1.4 Runtime data flow (setrik.cz public site)

1. **Ingest:** leaflet-review-app writes `imports` + `offers_raw` / `offers_quarantine` with the service-role client (commit / approve / monitor pipelines). setrik-cz also accepts `POST /api/import` gated by `IMPORT_SECRET` (`src/lib/importOffers.ts`).
2. **Classify:** `src/lib/importClassify.ts` decides raw vs quarantine.
3. **Public read:** `fetchOffersForHome()` / `fetchOffersVisible.ts` read **`offers_visible`** (live view; **no CREATE in this repo**, only `sql/002_offers_visible_expected_columns.md`). Overlay: editorial (`product_editorial_overrides`), admin overrides, image overrides, ranking, CMS homepage order.
4. **Admin edit path:** `/admin` SSR-loads CMS dashboard + **full catalog** via `loadAdminEditorData()` → `fetchAllOffersForHome()` (no 120-item public cap) and mutates through `/api/admin/*` using the service-role client **after** `requireAdminApi()`.

### 1.5 Live ID contract (do not guess from `sql/001`)

From `src/lib/offerId.ts` and import runtime:

| Object | Production / app contract |
|---|---|
| `imports.id` | **UUID** text |
| `offers_raw.id` | **BIGINT** (decimal text in app) |
| `offers_quarantine.id` | **BIGINT** (decimal text in app) |

`sql/001_imports_and_quarantine.sql` still creates `imports.id bigint` and `offers_raw.import_id bigint`. **Re-running `sql/001` against production would not match the live contract.** Leaflet’s migration `20250324120000_leaflet_admin.sql` creates UUID `offers_raw` / `imports` / `offers_quarantine` and **must not be applied** to Setrik production.

Leaflet **runtime** ingest treats `imports.id` as UUID string (`leaflet-review/processor.ts`, `lib/data/import-batches.ts`) and inserts `offers_raw` rows expected by the public site.

---

## 2. Current routes

### 2.1 setrik-cz public pages (`src/app/`)

Shared chrome: root `layout.tsx` (`AppNav`, `SiteFooter`, `AuthProvider`, shopping-list provider, CMS-driven nav). `next.config.ts` permanent redirects: `/moznosti-reseni` → `/plan-nakupu`, `/nakupni-seznam` and `/nabidkova-karta` → `/mapa`. Page-level aliases then send `/mapa` (and the leftover `/nabidkova-karta` page) to `/muj-nakupni-seznam`. No App Router route groups.

| Route | File | Notes |
|---|---|---|
| `/` | `page.tsx` | Home feed. `dynamic = "force-static"` for Cloudflare Static Assets. |
| `/akce` | `akce/page.tsx` | Canonical public offers listing (search, filters, carousel). Cold-stream smoke in CI. |
| `/hledani` | `hledani/page.tsx` | **Alias** → `/akce` via `buildAkceAliasTarget` (query preserved). |
| `/prehled` | `prehled/page.tsx` | Redirect → `/hledani`. |
| `/slevy` | `slevy/page.tsx` | Public taxonomy hub. |
| `/slevy/[category]` | `slevy/[category]/page.tsx` | Category + subcategory. |
| `/obchody` | `obchody/page.tsx` | Retailer directory. |
| `/obchody/[retailer]` | `obchody/[retailer]/page.tsx` | Retailer page. |
| `/obchody/[retailer]/[branch]` | `obchody/[retailer]/[branch]/page.tsx` | Branch deep-link. |
| `/poloha` | `poloha/page.tsx` | Location / radius / store-limit. Prerendered static asset. |
| `/plan-nakupu` | `plan-nakupu/page.tsx` | Basket optimizer (P04). |
| `/muj-nakupni-seznam` | `muj-nakupni-seznam/page.tsx` | Account/local shopping list (P05). |
| `/mapa` | `mapa/page.tsx` | Permanent redirect → `/muj-nakupni-seznam`. |
| `/nabidky/[slug]` | `nabidky/[slug]/page.tsx` | Offer detail. |
| `/nabidka/[id]` | `nabidka/[id]/page.tsx` | Legacy redirect → `/nabidky/[slug]`. |
| `/produkt/[slug]` | `produkt/[slug]/page.tsx` | Canonical product (P06). |
| `/zrnka` | `zrnka/page.tsx` | Beans / gamification. Prerendered static asset. |
| `/prihlaseni` | `prihlaseni/page.tsx` | Login / signup. `force-static`. Own `layout.tsx`. |
| `/podminky` | `podminky/page.tsx` | Terms. Prerendered static asset. |
| `/nabidkova-karta` | `nabidkova-karta/page.tsx` | Config redirect to `/mapa`, then shopping list. |
| `/moznosti-reseni` | `moznosti-reseni/page.tsx` | Config redirect to `/plan-nakupu`. |
| `/sitemap.xml` | `sitemap.ts` | Sitemap. |
| `/robots.txt` | `robots.ts` | Disallows `/admin/` and `/api/` when indexable. |

### 2.2 setrik-cz admin pages

All except `/admin/login` call `requireAdminPage`. Admin shell is **not** a separate root layout; pages share public chrome plus `admin/layout.tsx` (nodejs, noindex).

| Route | Purpose |
|---|---|
| `/admin` | Unified CMS panel (`AdminCmsPanel`): dashboard, homepage, offers, content, nav, media, SEO, taxonomy, settings, history. **SSR-loads full catalog + CMS dashboard.** |
| `/admin/login` | Immediate redirect to `/prihlaseni?next=…`. |
| `/admin/editor` | Product editorial editor (`AdminProductEditor`); also SSR-loads `loadAdminEditorData()`. |
| `/admin/images` | Manual image overrides (`AdminImagesClient`). |
| `/admin/homepage` | Homepage ranking contract preview (`loadHomepagePageData`). |
| `/admin/homepage-explanations` | `homepage_explanation_traces`. |
| `/admin/offers` | Stub linking editorial / price APIs. |
| `/admin/review` | Stub linking anomaly / expiry / content APIs. |
| `/admin/qa` | QA pipeline over live offers. |
| `/admin/quarantine` | `offers_quarantine` browser. |
| `/admin/last-import` | Recent `imports` + raw/quarantine counts. |
| `/admin/duplicate-report` | View `offers_duplicate_report`. |
| `/admin/duplicate-report/[key]/[storeId]` | Duplicate group detail. |
| `/admin/duplicate-between-imports` | View `offers_duplicate_between_imports`. |
| `/admin/duplicate-between-imports/[key]/[storeId]` | Cross-import duplicate detail. |
| `/admin/offer-identity` | `canonical_offers`, `offer_source_mappings`, `offer_identity_conflicts`. |
| `/admin/template-relearning` | `template_lineage`, recovery/replay tables. |
| `/admin/nahled` | CMS concept preview (noindex). |
| `/admin/check` | Session/admin identity smoke (`data-testid` OK). |

`AdminCmsPanel` tabs (query aliases): `prehled`, `homepage`, `nabidky`, `obsah`, `menu`, `media`, `seo`, `ciselniky`, `nastaveni`, `historie`. `AdminEditorialConsole` exists under `src/components/admin/` but is **not mounted** on any page (tests only).

### 2.3 setrik-cz API / auth route handlers

**Public / mixed**

| Method | Path | Auth | Purpose |
|---|---|---|---|
| GET | `/ping` | none | App identity JSON; no DB. (`src/app/ping/route.ts`, not under `/api`.) |
| GET | `/api` | none | JSON endpoint index (incomplete vs actual admin surface). |
| GET | `/api/health` | none | Liveness; also published as a **static** Cloudflare asset that does **not** check Supabase. |
| GET | `/api/health/readiness` | none | Worker readiness: queries `offers_visible`. |
| GET | `/api/health/metrics` | **admin** (`requireAdminApi`) | Pipeline metrics. |
| GET | `/api/search/suggestions` | none | Search suggestions from `offers_visible`. |
| GET | `/api/offers/export` | none (public filters) | CSV export of catalog. |
| GET | `/api/import` | none | Import help text. |
| POST | `/api/import` | `IMPORT_SECRET` header `x-import-secret` | Batch ingest via service role. Returns 503 if secret unset. |
| GET | `/api/import/last` | `IMPORT_SECRET` **or** admin session | Recent imports. |
| POST | `/api/auth/login` | credentials | `signInWithPassword`; sets cookies on the JSON response. |
| GET | `/auth/callback` | Supabase `code` | PKCE / magic-link exchange; safe `next` path. |

**Admin** (all `requireAdminApi` unless noted). Cookie presence is fail-closed 401 before session lookup.

| Method | Path | Purpose |
|---|---|---|
| GET | `/api/admin/check` | `{ ok, user, correlationId }` |
| GET/POST | `/api/admin/content` | CMS `content_entries` read/write |
| GET/POST | `/api/admin/editorial` | Product editorial, matching/term rules, review queue, rollback |
| GET | `/api/admin/editorial-preview` | Preview editorial on `offers_visible` |
| GET/POST | `/api/admin/offer-override` | `product_editorial_overrides` / offer admin overrides |
| GET | `/api/admin/price-history` | Price history for an offer |
| GET/POST | `/api/admin/price-anomalies` | Anomaly queue on `offers_raw` |
| GET/POST | `/api/admin/price-normalization` | `price_normalization_audit` |
| GET/POST | `/api/admin/expiry-urgency` | Expiry queue |
| GET/POST | `/api/admin/confidence` | Confidence on `offers_visible` |
| GET | `/api/admin/invariant-rejects` | Invariant rejects |
| GET/POST | `/api/admin/cross-store-matches` | Cross-store matching |
| GET/POST | `/api/admin/offer-identity` | Canonical identity |
| GET | `/api/admin/duplicate-details` | Duplicate report detail |
| GET | `/api/admin/duplicate-between-imports-details` | Cross-import detail |
| GET | `/api/admin/images/offers` | Image admin offer list |
| GET | `/api/admin/images/meta` | Image metadata |
| GET | `/api/admin/image-picker` | Picker over `offers_visible` |
| POST/DELETE | `/api/admin/images/override` | `offer_image_overrides` |
| GET/POST | `/api/admin/shadow-images` | Shadow image matching on `offers_raw` |
| POST | `/api/admin/media/upload` | Upload to Storage bucket `product-types` + `media_library` |
| GET/POST | `/api/admin/promo-badges` | `ai_promo_badge_policy` |
| GET | `/api/admin/promo-badges/ctr-report` | `promo_badge_events` |
| GET | `/api/admin/audit-events` | Business / admin audit events |
| GET | `/api/admin/watchlist-alerts` | Watchlist alert tables |
| GET | `/api/admin/cart-snapshots` | Cart snapshot tables |
| GET | `/api/admin/session-memory` | Session memory |
| GET/POST | `/api/admin/self-ranking` | Ranking traces (`editorial_runtime_events`) |
| GET | `/api/admin/self-healing-debt` | Healing debt on `offers_raw` |
| GET | `/api/admin/store-preference-analytics` | Store preference events |
| GET/POST | `/api/admin/homepage-explanations` | Homepage explanation traces |
| GET/POST | `/api/admin/template-relearning` | Template lineage / replay corpus |
| GET/POST | `/api/admin/pattern-memory` | `approved_pattern_memory` |
| GET/POST | `/api/admin/ocr-rescue-pricing` | `ocr_rescue_decisions` |
| GET/POST | `/api/admin/basket-completion` | Basket completion on `offers_raw` |

**Missing handler:** clients POST to `/api/runtime-events` (`src/lib/runtimeEventClient.ts`, `src/lib/analytics/trackEvent.ts`). **There is no `src/app/api/runtime-events` route.** Events are dropped unless something else captures them.

**No `/api/cron/*` in this repository.** Cron scheduling for ranking refresh / leaflet fetch lives on leaflet-review-app Vercel, not on the Cloudflare Worker.

**No logout/signup Route Handlers.** Signup is `supabase.auth.signUp` in `PrihlaseniClient`. Logout is `supabase.auth.signOut()` in `AuthProvider`.

### 2.4 Middleware

`src/middleware.ts` matcher is almost all paths except static assets. Homepage `/` skips auth refresh. Other paths call `updateSession` (`src/lib/supabase/middleware.ts`): refresh cookies, **1.5s timeout, fail-open**. Middleware does **not** redirect guests away from `/admin`. Authorization is page/API-level.

On OpenNext Cloudflare, Next middleware may not run the same way as Node; public HTML is Static Assets first (`run_worker_first: false`).

### 2.5 leaflet-review-app routes (separate app)

Pages include `/` (dashboard), `/upload`, `/review`, `/review/rejected`, `/quarantine`, `/quarantine/local`, `/batches`, `/batches/[id]`, `/history`, `/parsers`, `/settings`, `/login`, `/forbidden`, `/product-types/gallery`, `/image-generation-requests`.

APIs (representative): `/api/intake`, `/api/extract`, `/api/commit`, `/api/leaflet-review`, `/api/leaflet-ai/process`, `/api/leaflet-ai/approve`, `/api/import-offers`, `/api/quarantine/action`, `/api/stats`, `/api/setrik/offers` (reads public catalog), `/api/generation-request`, plus a large `/api/leaflet-monitor/*` test/probe surface and Vercel crons:

```
GET /api/cron/fetch-kaufland-leaflet     13 7 * * *
GET /api/cron/fetch-lidl-leaflet         17 7 * * *
GET /api/cron/fetch-penny-leaflet        23 7 * * *
GET /api/cron/fetch-billa-leaflet        29 7 * * *
GET /api/cron/send-leaflet-notifications 45 7 * * *
```

`/api/cron/fetch-albert-leaflet` exists in source but is **not** listed in `vercel.json` crons. Leaflet `test:auth-route-coverage` expects every API in `lib/auth/access-matrix.ts`; **~48 routes are unlisted** (crons, leaflet-ai, leaflet-review, leaflet-monitor). That test fails on current leaflet `main` even before open-admin is considered.

---

## 3. Current modules

### 3.1 setrik-cz (`src/`)

| Area | Paths | Role |
|---|---|---|
| App Router | `src/app/**` | Pages + Route Handlers |
| Public UI | `src/components/**` | Nav, cards, auth, shopping list, offer detail |
| Admin UI | `src/components/admin/**` | `AdminCmsPanel`, product editor, images, CMS editors |
| Domain | `src/domain/offers/**` | Normalize, price model, QA, pipeline mode, taxonomy |
| Env / clients | `src/lib/supabaseEnv.ts`, `src/lib/supabaseClient.ts`, `src/lib/supabase/{browser,server,middleware}.ts`, `src/lib/supabaseAdmin.ts` | Public URL/anon, cookie SSR, service role |
| Admin gate | `src/lib/admin-guard.ts` | `requireAdminPage` / `requireAdminApi` |
| Admin data | `src/lib/loadAdminEditorData.ts`, `loadAdminCmsDashboard.ts`, `offerEditorial.ts`, `offerAdminOverrides.ts`, `offerImageOverrides.ts` | Catalog + CMS + overlays |
| Catalog read | `src/lib/fetchOffersVisible.ts`, `loadHomepagePageData.ts`, `loadHomeOffersFeed.ts` | `offers_visible` + ranking |
| Import | `src/lib/importOffers.ts`, `importClassify.ts`, `app/api/import` | Secret-gated ingest |
| Identity | `src/lib/offerId.ts` | UUID imports / bigint offers |
| CMS | `src/lib/content.ts`, `cmsNavigation.ts`, `cmsHomepageBlocks.ts`, `cmsSiteSettings.ts` | `content_entries` |
| Images | `src/lib/product-types.ts`, `productImageGallery.ts`, `offerImageTrust.ts` | Bucket `product-types` |
| Analytics | `src/lib/analytics/**`, `runtimeEventClient.ts` | First-party events to **missing** `/api/runtime-events` |
| Location | `src/lib/location.ts`, `storeBranches.ts` | Radius / `store_branches` |
| Cron | **absent** | No refresh-views route in this repo |

### 3.2 leaflet-review-app modules

| Area | Paths | Role |
|---|---|---|
| Auth (disabled) | `lib/auth/guards.ts` | Open-admin stub |
| Intake / OCR | `app/api/intake`, `extract`, `ocr-lidl-page`, parsers | PDF / image extract |
| Review / commit | `app/api/leaflet-review`, `commit`, `leaflet-ai/approve` | Writes `offers_raw` / quarantine |
| Monitor | `lib/leaflet-monitor/**`, `app/api/cron/fetch-*-leaflet` | Scheduled retailer leaflet fetch |
| Setrik read | `lib/setrik/public-offers.ts` | Reads `offers_raw` for admin dashboard |
| Storage | bucket `leaflet-pdfs` / `leaflet-intake` (private) | PDF originals; shared `product-types` for images |

Leaflet does **not** own offer editorial (hide/feature/CMS). That lives in setrik-cz `/admin`. `import_batches` / `offers_staging` exist only in the unused greenfield SQL file; runtime TypeScript never writes them. Primary commit uses transactional `pg` (`SUPABASE_DB_URL` / `DATABASE_URL`) in `lib/db/pg.ts`. One Server Action remains: `app/login/actions.ts` `logoutAction`. Session refresh is `proxy.ts`, not `middleware.ts`.

---

## 4. Current database dependencies

### 4.1 Authority order

1. Live production metadata in `docs/database-schema-reproducibility.md` (2026-08-11): ~99 public relations; `offers_visible` exists as a definer-context view; remote migration history is timestamped and **not** the same as `sql/`.
2. Application ID contract: `src/lib/offerId.ts`.
3. Incremental `sql/001` … `sql/040` (plus markdown notes `002`, `007`, `025`). Forward patches / proposals. Several files say they must not be applied blindly.
4. Leaflet SQL under `supabase/migrations/` — **greenfield UUID catalog**. Dangerous if applied to production.

There is **no** `src/lib/database.types.ts` generated dump in this repository.

### 4.2 Objects referenced by setrik-cz application code

**Catalog / import**

| Relation | In local `sql/` | Used by |
|---|---|---|
| `offers_visible` | **No DDL** (column note only) | Primary public + health + admin reads |
| `offers_raw` | Altered across many files; table create not in `001` | Import, admin queues, fallback feed, snapshots trigger |
| `offers_quarantine` | `001`, `002` | Import + `/admin/quarantine` |
| `imports` | `001` (bigint — **mismatches live UUID**) | Dual runtime shapes: legacy `source`/`meta` vs live `source_type`/`source_url`/`note` (`importOffers.ts`, `importHistory.ts`) |
| `offers_duplicate_report` | view `009` | Admin duplicate report |
| `offers_duplicate_between_imports` | view `010` | Admin cross-import report |

**Editorial / CMS / media**

`content_entries`, `content_entry_audit`, `media_library` (`sql/036`; public view `content_entries_public` in `037`, used in tests not live app reads), `product_editorial_overrides`, `product_editorial_audit`, `product_term_rules`, `product_matching_rules`, `offer_admin_overrides`, `offer_image_overrides`, `entity_asset_assignments`, `entity_asset_assignment_audit`, `entity_workflow_states`, `entity_workflow_audit`, `admin_review_queue`, `editorial_runtime_events`, `homepage_explanation_traces`.

Most editorial tables are **present in production** (reproducibility doc) but **have no complete local CREATE**.

**Identity / matching**

`canonical_offers`, `offer_source_mappings`, `offer_identity_conflicts` — used by `/admin/offer-identity`; no local DDL found.

**User / shopping**

`user_shopping_list` (`027` / `034` / `035` overlap), `user_watchlist` (`026`), `carts`, `cart_items`, `shopping_plans`, `plan_items`, `user_shopping_match_policy_audit` (`039`), `profiles`, `user_beans`, `referral_codes`, `referral_redemptions` (`030`–`031`).

**Location**

`retailers`, `store_branches` — `sql/013` uses bigint `retailers.id` and `store_branches.retailer_id`. Production CI smoke and `sql/038` treat `retailer_id` as text slugs (`lidl`, `kaufland`, `albert`) with `branch_name`, `postal_code`, `is_active`. **`sql/013` is not the live branch shape.**

**Pricing / ranking / AI ops**

`offer_price_snapshots` (`025`, hardened `040`), `brand_aliases`, `sponsored_campaigns`, `homepage_sponsored_impressions`, `ai_promo_badge_policy`, `promo_badge_events`, `price_normalization_audit`, `approved_pattern_memory`, `ocr_rescue_decisions`, `template_lineage`, `recovery_confidence_history`, `replay_corpus_versions`, `product_type_generation_requests`, `business_audit_events`.

**Watchlist / cart admin**

`watchlist_alert_events`, `watchlist_items`, `watchlist_alert_deliveries`, `watchlist_dedup_keys`, `watchlist_user_preferences`, `cart_snapshot_events`, `cart_snapshots`, `cart_export_builds`.

**Authz / audit**

`admin_users` (`033`), `admin_audit_log` (production present; **no complete local CREATE**; inserts go through the **cookie** server client in `admin-audit-logger.ts`, which is RLS-sensitive).

### 4.3 RPCs used by setrik-cz

| RPC | Source | Caller |
|---|---|---|
| `is_admin()` | `sql/033` SECURITY DEFINER | `admin-guard.ts` (cookie client) |
| `beans_on_page_visit()` | `sql/031` | `useBeans.ts` |
| `beans_on_watchlist_add()` | `sql/031` | `beansRpc.ts` |

No `refresh_ranking_materialized_views` caller in this repo.

### 4.4 Storage

| Bucket | Public? | Writers |
|---|---|---|
| `product-types` | yes (CI smoke fetches a PNG) | Admin media upload (service role); public read URLs |
| `leaflet-pdfs` | no (leaflet SQL) | leaflet-review-app |

Production reproducibility doc: bucket `product-types` public; no `storage.objects` policies observed at audit time. App validates JPEG/PNG/WebP/GIF ≤ 6 MiB.

### 4.5 RLS summary (do not weaken)

- `is_admin()` is SECURITY DEFINER, granted to `authenticated`, revoked from `public` (`sql/033`).
- `admin_users`: authenticated may SELECT own row; service role used for guard fallback.
- Production 2026-08-11: **63 public tables with RLS disabled**; some RLS-enabled tables had **no policies** (`admin_audit_log`, `brand_aliases`, `carts`, `cart_items` listed as examples). Enabling RLS without matching policies would break callers.
- `sql/022` historically proposed **anon+authenticated SELECT true** on `imports` / `offers_raw` / `offers_quarantine`. `sql/033` later restricts those SELECTs to `is_admin()`. Do not re-apply `022` on production.
- `sql/036` granted broad `content_entries` SELECT; `037` hardens via `content_entries_public`. Reproducibility doc: production was already tighter than `036`; `037` was not necessarily applied.
- `sql/038`: `store_branches` public SELECT only where `is_active = true`; writes revoked from anon/authenticated.
- `sql/040`: `offer_price_snapshots` public SELECT; writes service_role; snapshot function in `private` schema.

### 4.6 Gaps (code uses, no complete DDL in `sql/`)

`offers_visible` (view body), `offers_raw` baseline CREATE, `admin_audit_log`, `offer_image_overrides`, `product_editorial_overrides` and sibling editorial tables, `canonical_offers` family, most AI/ops tables, live `store_branches` column set, live `imports` UUID + `source_type` / `source_url` / `note` / `import_batch_key` columns used by leaflet runtime.

---

## 5. Current authentication and authorization

### 5.1 setrik-cz clients

| Client | File | Key | Scope |
|---|---|---|---|
| Browser cookies | `src/lib/supabase/browser.ts` | anon / publishable | User session |
| Server cookies | `src/lib/supabase/server.ts` | anon / publishable + cookies | RSC / some audit inserts |
| Middleware | `src/lib/supabase/middleware.ts` | **env only** (no `supabaseEnv` fallback) | Cookie refresh |
| Legacy singleton | `src/lib/supabaseClient.ts` | anon / publishable | Many data helpers |
| Admin / service | `src/lib/supabaseAdmin.ts` | **`SUPABASE_SERVICE_ROLE_KEY` only** | Bypasses RLS after JWT role assert |

`getSupabaseServiceRoleKeyFromEnv()` has **no public fallback**. `assertSupabaseServiceRoleJwt()` rejects keys whose JWT `role` is not `service_role` (prevents pasting the anon key). Grep shows the service role is not assigned to `NEXT_PUBLIC_*`.

`supabaseEnv.ts` **does** hardcode a production **public** URL and publishable key fallback so Cloudflare prerender does not crash. That is not the service role. Middleware does **not** use that fallback: if Worker `vars` omit public keys, session refresh no-ops.

### 5.2 Login flow (setrik.cz)

1. `/prihlaseni` client: password → `POST /api/auth/login` (`signInWithPassword`, cookies on response) or `signUp` via browser client.
2. Magic/OAuth: `/auth/callback` exchanges `code`, writes cookies on redirect. Default `next` is `/hledani`.
3. `/admin/login` only redirects to `/prihlaseni`.
4. Logout: client `signOut()` (no dedicated route).

### 5.3 Admin authorization (setrik.cz)

`evaluateAdminGuardState` in `src/lib/admin-guard.ts`:

1. Incomplete public Supabase env → deny `no_session`.
2. Cookie `getUser()` (2s timeout). Guest → deny.
3. **Local-only bypass:** `NODE_ENV=development` **and** `ALLOW_DEV_ADMIN_BYPASS=true`. Wrangler sets this **false** in production vars.
4. Cookie client RPC `is_admin()`. If `true`, allow (still requires service-role client for returned `supabase`).
5. Else service-role SELECT `admin_users` by `user_id`.
6. Else emergency **`ADMIN_EMAIL_ALLOWLIST`** (comma/semicolon emails). Documented as ops bypass, not a replacement for `admin_users`.
7. Pages: unauthenticated → `/prihlaseni?next=`; non-admin → `error=forbidden`; config/lookup → `admin_config` / `admin_lookup`.
8. APIs: no cookie → **401**; unauthenticated → 401/503; lookup/config failure → **503**; authenticated non-admin → **403**.

There is **no role hierarchy** (no operator/editor/viewer). A user is admin or not. `app_metadata.role` is **not** consulted.

`requireAdminApi` also requires a `sb-*-auth-token` cookie **before** creating the server client.

### 5.4 Secrets orthogonal to admin session

- `IMPORT_SECRET`: write `offers_raw` without `admin_users`.
- Leaflet `CRON_SECRET`: scheduled fetch. Not present in setrik-cz `.env.example`.

### 5.5 leaflet-review-app

Designed roles (`admin` / `operator`) remain in tests and leftover auth routes. **Runtime guards always allow.** Any client that can reach the deployment can call leaflet APIs except cron routes that check `CRON_SECRET`. This is the largest security-boundary difference between the two apps.

### 5.6 Shared identity

Same Supabase Auth project. setrik.cz cookies are host-bound to `setrik.cz`. Leaflet on Vercel has separate cookies. No SSO. Unifying admin should use **`admin_users` + `is_admin()`** (already enforced on the public site), not leaflet `app_metadata.role` and not open-admin.

---

## 6. Current infrastructure

### 6.1 Environment variables (setrik-cz)

From `.env.example` and code (values not reproduced):

| Variable | Where used | Client-visible? |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | clients, middleware, product-types URLs, CI | yes |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | clients / middleware fallback | yes |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_DEFAULT_KEY` | preferred public key; wrangler `vars`; CI | yes |
| `SUPABASE_URL` | optional server fallback in `supabaseEnv.ts` | no |
| `SUPABASE_SERVICE_ROLE_KEY` | `supabaseAdmin.ts`, import routes, backfill script | **no — server-only** |
| `NEXT_PUBLIC_SITE_URL` | `siteUrl.ts`, SEO tests, wrangler `vars` | yes |
| `NEXT_PUBLIC_OFFERS_PIPELINE_MODE` | `strict` \| default `legacy` feed gate | yes |
| `IMPORT_SECRET` | `/api/import`, `/api/import/last` | no |
| `ADMIN_EMAIL_ALLOWLIST` | admin-guard emergency allow | no |
| `ALLOW_DEV_ADMIN_BYPASS` | local admin bypass; wrangler `false` | no |
| `RELEASE03_TRACE` | homepage debug logs | no |
| `SETRIK_ENABLE_INFERENCE_AUDIT_APPEND` | inference audit append | no |
| `CLOUDFLARE_API_TOKEN` / `CLOUDFLARE_ACCOUNT_ID` | CI deploy | no (GitHub secrets) |

Not in `.env.example` and **not used** in this repo: `CRON_SECRET`, `NEXT_PUBLIC_GA_MEASUREMENT_ID`.

Wrangler `vars` currently bake public site URL, public Supabase URL, public publishable key, and `ALLOW_DEV_ADMIN_BYPASS=false`. Service role and import secret are expected via `wrangler secret put` (comment in `.env.example`).

### 6.2 Vercel (setrik-cz)

- **No `vercel.json`.**
- **No Vercel job in `.github/workflows/ci.yml`.** CI is Cloudflare: `npm ci`, lint, test, typecheck, `next` build, `cf:build`, then on `main` push `wrangler deploy --keep-vars` and production HTTP smoke.
- Historical Vercel mentions exist in older `docs/audits/*` and must not be treated as current production.

### 6.3 Cloudflare / OpenNext (setrik-cz) — production

| Item | Detail |
|---|---|
| Adapter | `@opennextjs/cloudflare` **1.20.2** (lockfile) |
| Config | `open-next.config.ts` default `defineCloudflareConfig()`; R2 incremental cache **commented out** |
| Worker | `wrangler.jsonc` name `setrik-cz`, `compatibility_date: 2026-08-16`, `nodejs_compat` |
| Assets | `.open-next/assets`, `html_handling: auto-trailing-slash`, **`run_worker_first: false`** |
| Publish | `scripts/publish-cloudflare-static-routes.mjs` copies prerendered HTML for `index`, `prihlaseni`, `slevy`, `poloha`, `zrnka`, `podminky` and a **static** `/api/health` JSON (`supabase: "not_checked"`) |
| Domain | `routes`: `setrik.cz/*` |
| Images binding | `IMAGES` |
| Observability | enabled |
| CI | deploy + cold-stream smoke for `/akce`, `/plan-nakupu`, offer detail; REST smoke for `offers_visible`, `offer_price_snapshots`, `store_branches` |

Admin routes are dynamic Node and are **not** in the static publisher list. They still compete with Workers CPU when SSR runs (`/admin` loads the full catalog).

### 6.4 Cron jobs

| Job | setrik-cz | leaflet-review-app |
|---|---|---|
| Retailer leaflet fetch (Lidl, Kaufland, Penny, Billa) | absent | Vercel cron ~07:xx UTC |
| Leaflet notifications | absent | Vercel cron 07:45 |
| Albert fetch | absent | route exists, **not** in `vercel.json` |
| Ranking MV refresh | **no route** | not in current `vercel.json` |

Public catalog freshness depends on leaflet Vercel writing `offers_raw` and on whatever defines `offers_visible` in production.

### 6.5 Analytics

- **No Google Analytics** package or `NEXT_PUBLIC_GA_MEASUREMENT_ID` in setrik-cz.
- First-party: `src/lib/analytics/trackEvent.ts` + `runtimeEventClient.ts` → `/api/runtime-events` (**missing route**).
- Leaflet: Vercel Analytics + Speed Insights.

### 6.6 Security headers

`next.config.ts` sets `X-Content-Type-Options`, `X-Frame-Options: DENY`, Referrer-Policy, Permissions-Policy, DNS-prefetch off. `public/_headers` mirrors some of this for Static Assets including `/api/health`.

---

## 7. Current testing

### 7.1 setrik-cz

| Command | Script |
|---|---|
| `npm run lint` | `eslint` |
| `npm test` | `vitest run` (`src/**/*.test.ts`) |
| `npm run typecheck` | `tsc --noEmit` |
| `npm run build` | `node scripts/build.mjs` (Next webpack build) |
| `npm run cf:build` | OpenNext + static-route publisher |
| `npm run verify:classify` | import classification check |
| **`npm run verify`** | **does not exist** |

~100 unit tests covering ranking, CMS, admin API guards (mocked), offer detail, shopping list, Cloudflare static-route contract, duplicate reports, etc.

**No Playwright / e2e in this repo.** Production coverage is CI curl smoke on `main` deploy. Admin HTML is **not** in that smoke list (intentionally public-route focused).

`vitest.config.ts` `include` is `src/**/*.test.ts` only (no `.tsx`).

### 7.2 leaflet-review-app

`npm run verify` is a long chain of node test scripts including `test:auth-route-coverage`. Auth is disabled in guards while coverage tests still exist — treat leaflet `verify` as a **separate** gate. Playwright specs live under `e2e/`.

---

## 8. Integration points with setrik.cz

Public setrik.cz does not call leaflet HTTP APIs. Integration is **Postgres + Storage + Auth**.

### 8.1 Shared writes (leaflet → public catalog)

| Table / bucket | Leaflet writer | setrik.cz reader |
|---|---|---|
| `imports` | processor, monitor, commit | last-import, counts |
| `offers_raw` | approve / commit / quarantine promote | `offers_visible` pipeline, admin |
| `offers_quarantine` | commit / quarantine APIs | `/admin/quarantine` |
| `product_type_generation_requests` | generation APIs | image enrichment |
| `leaflet-pdfs` | intake | not read by public site |
| `product-types` | possible image keys | public cards |

Leaflet does **not** write `product_editorial_overrides`, CMS `content_entries`, `offer_image_overrides`, `admin_users`, or homepage CMS keys. Those are setrik-cz admin.

### 8.2 Shared reads

- Public home reads `offers_visible` (definition not in git). If that view selects from `offers_raw` with date/QA filters, leaflet commits become public without a setrik.cz deploy.
- Leaflet `GET /api/setrik/offers` and `app/page.tsx` read **`offers_raw` directly** (not `offers_visible`). `HOMEPAGE_DB_READS_ENABLED` must be `"true"` or those reads return empty (circuit breaker in `lib/setrik/public-offers.ts`).
- CI on setrik-cz smokes `offers_visible` and `store_branches` with the **anon/publishable** key.

### 8.3 ID / column contract (hard)

- `imports.id` UUID; leaflet runtime inserts `source_type`, `source_url`, `note`, `import_batch_key`, `import_contract_version`.
- `offers_raw.id` bigint identity in production (app + setrik `offerId.ts`). Leaflet **migration file** uses UUID — runtime insert paths must keep using the live table, not that migration.
- `sql/001` bigint `imports` is stale relative to both apps’ runtime.
- Leaflet `/api/batches/item` POST inserts `id: randomUUID()` into `offers_raw` — **incompatible with bigint PK**. Prefer `/api/commit` (omits `id`, uses identity).

### 8.4 Auth and cookies

No shared session. Compromising leaflet (open-admin + service role) is compromising the catalog regardless of setrik.cz `is_admin()`.

### 8.5 Images

Public cards resolve Storage `product-types` plus `offer_image_overrides` and editorial asset assignments. Leaflet may stamp `approved_image_key` / notes on `offers_raw`. Dual writers can race; unified admin must not invent a third catalog.

---

## 9. Missing pieces for the planned unified Šetřík Admin

Roadmap **P19** (admin/data cockpit) is **PARTIAL**: import, QA, matching, images, anomalies, audit exist as scattered `/admin/*` pages and APIs; leaflet intake is a second app with auth off; RLS classification is incomplete.

| Capability | setrik-cz `/admin` | leaflet-review-app | Unified admin needs |
|---|---|---|---|
| Real session auth | yes (`is_admin` / `admin_users`) | disabled (`open-admin`) | One gate; never port open-admin |
| Roles | binary admin | designed operator/admin, unused | Decide binary vs operator; map leftover JWT roles read-only first |
| CMS / homepage / SEO / nav | yes (`AdminCmsPanel`) | no | Keep setrik implementation |
| Offer editorial / image override | yes | no | Keep setrik implementation |
| Quarantine + last import + duplicates + QA | yes | quarantine/dashboard yes | Merge UX, keep live tables |
| Leaflet upload / OCR / review / commit | no | yes | Port **behind `requireAdminApi`** |
| Cron leaflet fetch | no | Vercel crons | Single scheduler after soak |
| User / `admin_users` management UI | no | leftover login | Audited first-class |
| Cloudflare-safe `/admin` | **no** (SSR full catalog) | N/A (Vercel) | No catalog SSR; worker-first `/admin` |
| Admin chrome without public nav | no | own shell | Admin shell |
| Server Actions | none | `logoutAction` only | Prefer existing Route Handlers |
| `offers_visible` DDL in git | missing | missing | Introspect; do not invent |
| Rebuildable schema | missing | dangerous UUID migration | Incremental `sql/041+` only |
| `/api/runtime-events` | client only | Vercel analytics | Add route or remove client |
| `npm run verify` umbrella | missing | exists | Optional; CI already has lint/test/typecheck/build/cf:build |
| E2E admin | no | Playwright | Auth + RLS matrix |
| Deploy target | Cloudflare Worker | Vercel | Keep **public site** on Cloudflare; choose one admin host |

---

## 10. Risk list

| ID | Risk | Severity | Notes |
|---|---|---|---|
| R1 | Leaflet **open-admin** + service role | **critical** | Reachable leaflet APIs can mutate `offers_raw` / quarantine / PDFs. |
| R2 | Dual authorization (`admin_users` vs unused JWT roles vs open-admin) | high | Easy to “unify” by copying the weaker gate. |
| R3 | `/admin` and `/admin/editor` SSR of the **full catalog** on Workers | high | CPU timeout / streamed loading; public Static Assets are unrelated. |
| R4 | `sql/001` ≠ live (`imports.id` bigint vs UUID) | high | Re-running baseline SQL would mismatch production. |
| R5 | Leaflet `20250324120000_leaflet_admin.sql` UUID `offers_raw` | **critical if applied** | Must never run against Setrik production. |
| R6 | `offers_visible` not in git; definer-context view | high | Public contract opaque; do not recreate from guesswork. |
| R7 | Catalog freshness owned by leaflet Vercel crons | high | Disabling leaflet without a replacement stale-feeds setrik.cz. |
| R8 | `IMPORT_SECRET` bypasses `admin_users` | medium | Intended for pipelines; leak = catalog write. |
| R9 | Missing `/api/runtime-events` | low | Dead client path. |
| R10 | `admin_audit_log` insert via **cookie** client | medium | RLS denial possible; production table had no policies at last introspection. |
| R11 | `run_worker_first: false` + no middleware guest bounce | medium | `/admin` depends on RSC `redirect()` completing within CPU. |
| R12 | Dual image / raw writers | medium | Race between leaflet commit and setrik editorial. |
| R13 | Static `/api/health` asset reports `supabase: "not_checked"` | medium | Liveness ≠ readiness; readiness route exists separately. |
| R14 | 63 production tables with RLS disabled (2026-08-11) | high | Blanket RLS enablement would break the public site. |
| R15 | `sql/013` vs live `store_branches` (`retailer_id` text slugs) | high | Applying `013` as written would not match CI smoke. |
| R16 | `sql/022` anon SELECT ALL on raw/import/quarantine | **critical if re-applied** | Superseded intent in `033`; do not revive. |
| R17 | `sql/027` vs `035` shopping-list overlap | medium | Reproducibility doc: do not apply 035 blindly over 027. |
| R18 | `ADMIN_EMAIL_ALLOWLIST` | medium | Second allowlist beside `admin_users`; keep server-only and empty in prod unless incident. |
| R19 | `ALLOW_DEV_ADMIN_BYPASS` | high if true in prod | Currently wrangler `false`. |
| R20 | Hardcoded public publishable fallback in `supabaseEnv.ts` | low | Public by design; must never grow a service-role fallback. |
| R21 | Leaflet `/api/setrik/offers` returns whether service role env exists | low | Boolean only; still an info leak. |
| R22 | No e2e for admin auth | medium | Guard regressions rely on unit mocks + production luck. |
| R23 | Mock/demo catalog temptation | **policy** | Neither app should grow a fake catalog for “admin demo”. |
| R24 | Cookie SSO across hosts | medium | Unified admin on a new origin needs explicit auth design. |
| R25 | Service role in client bundle | **critical if introduced** | Current setrik-cz does not. Keep `supabaseAdmin.ts` server-only. |
| R26 | Leaflet test routes delete `offers_raw` / `imports` | high if reachable in prod | `/api/leaflet-monitor/test-*` cleanup helpers. Open-admin makes this worse. |
| R27 | Leaflet `/api/batches/item` POST uses UUID `offers_raw.id` | high | Incompatible with production bigint identity. `/api/commit` omits `id`. |
| R28 | Leaflet public homepage reads `offers_raw`, not `offers_visible` | medium | Bypasses the public view contract; gated by `HOMEPAGE_DB_READS_ENABLED`. |

---

## 11. Migration strategy requiring zero public-site downtime

Public setrik.cz must keep serving prerendered catalog HTML from Cloudflare Static Assets. **Do not** couple admin unification to a public-site rewrite, schema rebuild, or DNS flip.

### Phase 0 — freeze (this audit)

- No unified admin implementation in this change set.
- No `sql/` rewrites of applied migrations.
- No delete/rename of `/admin` or leaflet routes.
- Do not apply leaflet SQL to production.
- Do not use mock offers as a stand-in for `offers_visible`.

### Phase 1 — make production `/admin` reachable (independent operational PR)

- Worker-first for `/admin` and `/api/admin` only.
- Optional middleware 307 for **missing session cookie** (not a substitute for `is_admin()`).
- Stop SSR of the full catalog; reuse existing `/api/admin/*` after gate.
- **Public routes stay Static Assets.** Zero change to `/` HTML pipeline.

### Phase 2 — single authorization source of truth

- Keep `is_admin()` / `admin_users` as the only write gate for editorial **and** any new admin host.
- Re-enable leaflet guards **before** widening exposure; do **not** port open-admin into setrik.cz.
- Inventory `app_metadata.role` vs `admin_users` with a **read-only** query first.
- Never put `SUPABASE_SERVICE_ROLE_KEY` in `NEXT_PUBLIC_*`.
- Keep `ADMIN_EMAIL_ALLOWLIST` empty in production except documented incidents.

### Phase 3 — additive admin surface

Preferred zero-downtime shape:

1. Keep **setrik.cz** Cloudflare Worker as the public site.
2. Add unified admin either:
   - **A (recommended):** new/expanded routes under `setrik.cz/admin/*` in **this** repo, absorbing leaflet **features** (not leaflet SQL), gated by `requireAdminApi`; or
   - **B:** keep leaflet on Vercel temporarily, turn auth on, check `admin_users`, treat as a second origin.
3. No public DNS change.
4. Leaflet write paths stay on `imports` / `offers_raw` / `offers_quarantine` with the live ID contract. Public `offers_visible` keeps reading them — **no cutover window** if inserts remain compatible.

### Phase 4 — absorb leaflet features without migrating the database

- Port intake/OCR/review UI/API **code** using bigint/UUID live contract.
- Leave `offers_raw`, `imports`, `offers_visible` in place.
- New tables only as **`sql/041_…` incremental** expand-contract migrations, never rebuild `001` or apply leaflet UUID SQL.
- Dual-run: leaflet Vercel + new admin routes may both write `offers_raw` during soak; public site unaware.

### Phase 5 — cut leaflet write traffic only after soak

- Move retailer fetch crons only after the new path has written successfully in production.
- Keep leaflet deploy until ingest + notifications are proven.
- **Do not** delete the leaflet repo while it still owns morning crons (R7).

### Phase 6 — never do these during unification

- Re-apply `sql/001`, `sql/013` as a baseline, `sql/022`, or leaflet UUID migration.
- Change `offers_visible` without read-only introspection + staging replay.
- Move public homepage off Static Assets onto Worker SSR.
- “Simplify” RLS to get admin working (R14).
- Replace live offers with mock catalogs in any environment used for production verification.
- Enable `ALLOW_DEV_ADMIN_BYPASS` on the Worker.

### Rollback

- Public site rollback = previous Worker + assets (existing Cloudflare deploy).
- Admin rollback = revert admin Worker routes and/or previous Vercel leaflet deploy. Public HTML does not depend on `/admin` completing.
- Database rollback is unnecessary if Phase 4 added only additive objects.

---

## Appendix A — Commands requested after this audit

Canonical setrik-cz verification is now:

```bash
npm install
npm run lint
npm test
npm run verify    # eslint → tsc → vitest (scripts/verify.mjs; not recursive)
npm run build
```

Leaflet-review-app `npm run verify` is a separate gate and was not used as a substitute for setrik-cz CI.

Historical results of the docs-only audit on `c0724e5` (verify missing, build failing on `HomeFeedOffer`) are superseded. **Current numbers are in Verified Production Baseline:** lint 0 errors / 11 warnings, **112 files / 618 tests**, verify 0, build 0, cf:build 0.

## Appendix B — Files that define the live admin boundary (setrik-cz)

- `src/lib/admin-guard.ts`
- `src/lib/adminGuestRedirect.ts`
- `src/lib/adminEditorData.ts`
- `src/lib/loadAdminEditorData.ts` (`server-only`)
- `src/lib/supabaseAdmin.ts`
- `src/lib/supabase/server.ts` / `browser.ts` / `middleware.ts` / `sessionCookie.ts`
- `src/lib/supabaseEnv.ts`
- `src/middleware.ts`
- `sql/033_admin_access.sql`
- `src/app/admin/**`
- `src/app/api/admin/**` including `editor-data`
- `wrangler.jsonc`
- `open-next.config.ts`
- `scripts/publish-cloudflare-static-routes.mjs`
- `scripts/verify.mjs`

## Appendix C — Explicit non-goals of this change set

- No unified admin UI, CMS expansion, analytics, SEO/marketing centers, AI, A/B tests, or feature flags
- No third admin application
- No merge of leaflet-review-app into setrik-cz
- No schema changes / destructive migrations
- No secret rotation
- No production deploy
