# Šetřík Admin — 36-point production completion

Snapshot: 2026-08-28, branch `cursor/admin-phase-2-analytics-6321`, release
candidate `5d3071a34e1b33289532f7206b58ec2c4b10f7ed` (implementation code
`48ec197`). Exact-candidate
[CI succeeded](https://github.com/Goshief/setrik-cz/actions/runs/33197419882).
Status vocabulary is restricted to **PRODUCTION VERIFIED**,
**CODE VERIFIED ONLY**, **PARTIAL**, and **FAIL**.

Production is **NO-GO**. `main` is still `4811150`; anonymous
`https://setrik.cz/admin` returns HTTP 200 with `Načítání` and a one-second
meta refresh, not the code-verified HTTP 307. PRs
[#12](https://github.com/Goshief/setrik-cz/pull/12),
[#13](https://github.com/Goshief/setrik-cz/pull/13), and
[#14](https://github.com/Goshief/setrik-cz/pull/14) are open. No item is marked
production verified without a live exercise.

Totals:

| PRODUCTION VERIFIED | CODE VERIFIED ONLY | PARTIAL | FAIL |
|---:|---:|---:|---:|
| 0 | 17 | 12 | 7 |

| # | Module | Status | Blocker / root cause | Implemented | Still required |
|---:|---|---|---|---|---|
| 1 | Executive Dashboard | CODE VERIFIED ONLY | Unmerged release; analytics DB absent | Bounded operational counts and progressive real analytics | Merge/deploy, migrate after privacy approval, authenticated live exercise |
| 2 | Live | CODE VERIFIED ONLY | Analytics not enabled | 15-second polling, exact active-session count, bounded/labeled event breakdowns | Privacy approval, migration, live data exercise |
| 3 | Event Tracking | CODE VERIFIED ONLY | No production schema; legal basis/consent unresolved | Same-origin bounded intake, allowlist, redaction, GPC/DNT, event-id retry dedupe | Privacy approval, retention job, migration, live write/read verification |
| 4 | Event Explorer | CODE VERIFIED ONLY | Analytics not enabled | Server filters, exact pagination count, detail, 5,000-row safe CSV | Migration and authenticated production exercise |
| 5 | Funnels | CODE VERIFIED ONLY | Analytics not enabled | Ordered bounded funnel RPC, segments, fail-closed query errors, labeled bounded breakdowns | Migration and production data validation |
| 6 | Drop-off | PARTIAL | No dedicated exact sequenced breakdown backend | Step entered/continued/exited/drop rates and exit-page RPC | Exact sequenced dimensional drop-off aggregation and live validation |
| 7 | Journeys | CODE VERIFIED ONLY | Analytics not enabled | Session pagination, timelines, outcomes, explicit error when safe bounds are exceeded | Migration and production exercise |
| 8 | Search | PARTIAL | Analytics not enabled; selected-query detail remains a labeled 1,000-row sample | Exact global totals RPC, query stats, trends, CTR, zero-result, attributed detail | Exact detail aggregate RPCs and production validation |
| 9 | Products | CODE VERIFIED ONLY | New aggregate RPC cannot be introspected/applied without Supabase access | Real `product_family_key` identities with exact bounded counts; no offer-as-product rows | Read-only production column verification, apply `042`, live exercise |
| 10 | Offers | CODE VERIFIED ONLY | Unmerged release | Exact-count server pagination over `offers_visible` | Deploy and authenticated production exercise |
| 11 | Price Intelligence | PARTIAL | Dedicated explorer absent | Existing price-history API, snapshots, normalization and price insight logic | Unified explorer, trend/comparison UI, live exercise |
| 12 | Deal Quality | PARTIAL | Existing controls are fragmented | Confidence, expiry, normalization, QA and offer-quality APIs | Unified deal-quality surface and production validation |
| 13 | Stores | CODE VERIFIED ONLY | Unmerged release | Bounded exact pagination of real `store_branches` | Deploy and authenticated exercise |
| 14 | Categories | CODE VERIFIED ONLY | `042` not applied | Replaced first-400 sample with exact grouped, bounded RPC | Introspect/apply `042`, production exercise |
| 15 | Data Quality | CODE VERIFIED ONLY | Unmerged release | Existing QA, invariant, confidence and duplicate surfaces preserved | Deploy and authenticated exercise |
| 16 | Anomalies | PARTIAL | No consolidated anomaly page | Price anomaly, expiry urgency, duplicate and conflict APIs/pages | Unified queue and production workflow exercise |
| 17 | SEO Command Center | PARTIAL | Search Console not configured | Existing CMS SEO fields/editor and public SEO metadata | Search Console credentials/data and consolidated dashboard |
| 18 | Technical SEO Audit | PARTIAL | No admin audit runner | Robots, sitemap, metadata and route contract tests | Crawl/indexability/performance audit UI and production exercise |
| 19 | Landing analytics | FAIL | No module/backend | No invented metrics | Implement only on approved real analytics data |
| 20 | Attribution | FAIL | No production attribution model | UTM capture exists in event/session contract | Approved model, schema, UI and validation |
| 21 | Campaigns | FAIL | No admin campaign module | Existing sponsored-domain tables/APIs are not a campaign console | Real campaign lifecycle and authorization |
| 22 | Retention/cohorts | FAIL | Placeholder only | Honest not-configured state | Cohort definitions, aggregate backend, privacy approval |
| 23 | Users/support | FAIL | Placeholder only | Admin-user access list is separate and not end-user support | Authorized user/support tooling with data minimization |
| 24 | GDPR/privacy | FAIL | No consent mechanism, privacy-request workflow, or approved legal basis | Intake honors GPC/DNT and strips direct identifiers | External privacy approval, consent decision, DSAR/deletion and retention operation |
| 25 | All-text CMS | PARTIAL | Registry does not prove every public literal is migrated | Existing registry/content editor with source fallbacks | Full literal inventory and incremental migration |
| 26 | CMS workflow | PARTIAL | Workflow/review tables exist but are not complete across content | Draft/review/media counts, audit and existing editorial workflows | End-to-end publish approvals, roles and production exercise |
| 27 | Homepage composer | CODE VERIFIED ONLY | Unmerged release | Existing homepage blocks/order/editor preserved in shell | Deploy and authenticated exercise |
| 28 | Media | CODE VERIFIED ONLY | Unmerged release | Existing image override, picker and bounded upload paths | Deploy, authenticated storage exercise, cleanup proof |
| 29 | Imports | CODE VERIFIED ONLY | Leaflet remains a separate open-admin writer | Existing import history/status preserved; UUID import identity retained | Deploy setrik UI; secure leaflet repository separately |
| 30 | Review/quarantine | CODE VERIFIED ONLY | Leaflet writer auth remains unsafe | Existing setrik review/quarantine/QA pages preserved; BIGINT offer IDs retained | Deploy and exercise; close external open-admin |
| 31 | Health | CODE VERIFIED ONLY | Production still old release | DB/storage system-health page plus liveness/readiness routes | Deploy and authenticated exercise |
| 32 | Errors/deployments | FAIL | No observability/deployment backend | Honest not-configured pages | Connect real Cloudflare/error sources with bounded APIs |
| 33 | Admins/RBAC | PARTIAL | Authorization is binary `admin_users`; no role model | Server-side `requireAdminPage`/`requireAdminApi`, route contract, fail-closed permission hooks | Reviewed RBAC migration and authenticated admin/non-admin matrix |
| 34 | Audit | CODE VERIFIED ONLY | Production audit schema cannot be introspected; no admin credentials | Paginated audit reader, service-role writer preference, mutation audit, write and read redaction | Schema/RLS verification and authenticated live mutation/read |
| 35 | Command search/saved views/exports/reports | PARTIAL | Reports placeholder; saved views are helpers only | Command palette, bounded search, URL filters, safe capped event CSV | Persisted saved views and real scheduled/report backend |
| 36 | Flags/A-B/AI | PARTIAL | Flags and A/B absent; no approved experiment allocation | Existing AI/promo/ranking operational APIs retained | Server-authorized flags, experiment exposure/outcome model, AI governance UI |

Cross-repository security fact: current `Goshief/leaflet-review-app` `main`
(`6978cb51`) still returns the synthetic `open-admin` actor from
`lib/auth/guards.ts`. This repository cannot safely eliminate that external
repository defect and must not copy or merge it.
