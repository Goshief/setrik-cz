# Šetřík Admin — final remediation record

Date: 2026-08-28
Implementation SHA: `48ec197`
CI-verified report candidate: `5d3071a34e1b33289532f7206b58ec2c4b10f7ed`
([successful CI](https://github.com/Goshief/setrik-cz/actions/runs/33197419882))
Outcome: **PARTIAL / production NO-GO**

This is a factual remediation record, not a later-phase roadmap. Completed
Phase 1/2 work was preserved.

## Fixed in this completion loop

- Added stable per-event IDs and database uniqueness so transport retries do
  not inflate analytics; session event counts increase only for inserted rows.
- Removed the duplicate search-click emission path.
- Corrected zero-result search counting: `search_performed` is the search
  denominator and `search_zero_results` is its outcome, not a second search.
- Added exact global search totals so totals and unique sessions are not summed
  from the capped top-80 query list.
- Made funnel query errors fail visibly instead of returning invented zeros.
- Made live active-session counts exact and labeled bounded live breakdowns.
- Made journey filters/timelines refuse silently truncated results and ask for
  a narrower range/page.
- Labeled bounded funnel and selected-search details when they are samples.
- Replaced the first-400 category calculation with an exact, bounded,
  service-role-only aggregate RPC.
- Replaced offer rows presented as “Products” with grouped real
  `product_family_key` identities and exact offer/store counts.
- Re-redacted audit `before`/`after` values on reads, including historical rows
  written before current sanitization.
- Added focused migration, analytics, catalog and audit tests.

## Incomplete actionable points only

1. Merge and deploy PRs
   [#12](https://github.com/Goshief/setrik-cz/pull/12),
   [#13](https://github.com/Goshief/setrik-cz/pull/13), and
   [#14](https://github.com/Goshief/setrik-cz/pull/14) through the normal
   protected GitHub/Cloudflare path. This agent has no supported write/merge
   action.
2. Fix the current production `/plan-nakupu` rendered-marker regression before
   declaring the public release gate green.
3. Authenticate the Supabase integration and perform privileged read-only
   introspection of `offers_visible`, migration history, analytics objects,
   functions, grants, RLS and indexes.
4. Apply `042_admin_catalog_aggregates.sql` only if that introspection confirms
   the referenced columns and migration history.
5. Obtain privacy/legal approval, choose consent/legal-basis behavior, and
   implement retention/deletion operations before applying
   `041_product_analytics.sql`.
6. After deploy, prove anonymous `/admin` is a fast HTTP 307 and all admin APIs
   deny anonymous users; then exercise every admin surface with a legitimate
   admin and a legitimate non-admin account.
7. In `Goshief/leaflet-review-app`, replace `open-admin` guards, cover all API
   routes, retain cron-secret separation, and prove BIGINT `offers_raw` writes.
   This is outside the setrik-cz repository and cannot be corrected on this
   branch.
8. Complete the modules marked PARTIAL/FAIL in
   `docs/admin-36-point-completion.md`; do not substitute mock data.

## Exact blockers

- **Deployment:** three unmerged PRs despite green candidate CI; production
  `main` remains `4811150`.
- **Database:** Supabase MCP is `needsAuth`; no privileged SQL access.
- **Privacy:** no approved legal basis/consent decision, DSAR/deletion workflow,
  or automatic raw-event retention operation.
- **RBAC exercise:** no legitimate production admin/non-admin credentials.
- **Leaflet security:** separate repository `main` `6978cb51` still hardcodes
  the synthetic `open-admin` actor.
- **Production evidence:** `/admin` is still HTTP 200 spinner/meta-refresh;
  analytics endpoints are not live; no deployment ID exists for this candidate.

The release must not be called 36/36 until these externally verifiable gates
are complete.
