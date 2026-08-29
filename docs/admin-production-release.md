# Šetřík Admin — production release record

Date: 2026-08-28
Release candidate SHA: `5d3071a34e1b33289532f7206b58ec2c4b10f7ed`
Implementation code SHA: `48ec197`
PR: [#14](https://github.com/Goshief/setrik-cz/pull/14)
Decision: **FAIL / NO-GO**

## Release state

- Production `main`: `48111501f7a345a905dfc8ce45c31909ed060965`
  ([commit](https://github.com/Goshief/setrik-cz/commit/48111501f7a345a905dfc8ce45c31909ed060965)).
- Latest `main` CI:
  [run 33187058757](https://github.com/Goshief/setrik-cz/actions/runs/33187058757)
  failed.
- PR #12 and #13 are open with successful checks. PR #14 is open, mergeable,
  and clean; CI for exact candidate `5d3071a34e1b33289532f7206b58ec2c4b10f7ed`
  succeeded in
  [run 33197419882](https://github.com/Goshief/setrik-cz/actions/runs/33197419882).
- No merge occurred, no `main` deployment ran, and no Cloudflare deployment ID
  exists for this candidate.
- The supported release path is merge to `main` followed by the repository CI
  Cloudflare deploy. This environment has read-only GitHub tooling and no
  supported merge action. Direct push to `main` was not used.

## Migration gate

Pending migrations:

1. `sql/041_product_analytics.sql`: analytics tables, indexes and RPCs,
   including event-id dedupe and exact global search totals.
2. `sql/042_admin_catalog_aggregates.sql`: exact, bounded category and product
   family aggregate RPCs.

No migration was applied. The Supabase integration reports `needsAuth`, so
read-only catalog/schema/RLS/function introspection and migration execution are
unavailable. Public REST proves `offers_visible` remains readable (HTTP 200)
and anonymous requests to `analytics_events` and
`admin_category_counts` return HTTP 404, but browser-role 404 cannot
distinguish absence from correctly revoked objects and is not a substitute for
privileged introspection.

`041` also has a separate policy blocker: persistent anonymous identifiers are
pseudonymous personal data, while the application has no consent mechanism,
approved legal basis, DSAR/deletion workflow, or automatic retention job.
Production analytics must remain disabled pending an explicit privacy decision.

No historical migration was replayed. `imports.id` remains UUID by contract;
`offers_raw.id` and `offers_quarantine.id` remain BIGINT. The stale `001`,
`013`, `022`, and leaflet UUID migrations were not run.

## Verification

| Gate | Result |
|---|---|
| Focused fixes | PASS — 4 files, 16 tests |
| TypeScript | PASS |
| `npm run lint` | PASS — 0 errors, 11 pre-existing warnings |
| `npm test` | PASS — 123 files, 652 tests |
| `npm run verify` | PASS — lint, typecheck, tests |
| `npm run verify:classify` | PASS — read-only |
| `npm run build` | PASS — admin/API routes dynamic |
| `npm run cf:build` | PASS — OpenNext Worker and static assets built |
| GitHub CI | PASS — exact candidate `5d3071a34e1b33289532f7206b58ec2c4b10f7ed` |
| Admin/auth/migration/boundary focus | PASS — 6 files, 12 tests |
| API authorization contract | PASS — every `/api/admin/**` handler covered |
| Service-role client boundary | PASS |
| Static `SUPABASE_SERVICE_ROLE_KEY` scan | PASS — 0 matches |
| Private credential-value pattern scan | PASS — 0 matches |
| Repository-provided browser E2E | NOT AVAILABLE — no Playwright/E2E script |
| Authenticated admin/non-admin browser matrix | FAIL — no legitimate credentials |

The string `service_role` (a public JWT role name used by the Supabase SDK)
exists in generated client dependencies. The secret environment variable name
and credential patterns do not.

## Runtime evidence

Local current code:

- anonymous `/admin`: HTTP 307 to `/prihlaseni?next=%2Fadmin`
- anonymous `/api/admin/analytics/overview`: HTTP 401
- `/prihlaseni?next=/admin`: HTTP 200 with login/password UI

Production old code:

- `/admin`: HTTP 200; response contains `Načítání`, `Administrace`, and
  `<meta http-equiv="refresh" content="1;url=/prihlaseni?next=%2Fadmin">`
- `/api/admin/analytics/overview`: HTTP 500
- `/api/runtime-events` GET: HTTP 500
- `/`, `/akce`, `/slevy`, `/slevy/napoje`, `/obchody`, `/obchody/lidl`,
  `/poloha`, `/muj-nakupni-seznam`, `/plan-nakupu`, `/zrnka`, `/prihlaseni`,
  `/podminky`, `/api/health`, and `/api/health/readiness`: HTTP 200
- `/akce` rendered marker `Všechny aktivní nabídky`: PASS
- `/plan-nakupu` rendered marker `Košík podle počtu obchodů`: FAIL

The HTTP availability smoke is green, but the rendered public regression suite
is not green and production admin behavior is unchanged. There is therefore no
production-completion claim.

## External blockers

- A repository maintainer must merge the ordered PR chain through the supported
  GitHub path.
- A Supabase-authorized operator must first perform privileged read-only
  introspection.
- Privacy/legal approval and a retention/deletion operating decision are
  required before applying `041`.
- Legitimate admin and non-admin accounts are required for the live RBAC matrix.
- `Goshief/leaflet-review-app` must remove synthetic `open-admin` in that
  separate repository before its write UI can be treated as secured.
