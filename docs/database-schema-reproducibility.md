# Database schema reproducibility audit

Audit date: 2026-08-11. This report contains metadata only. No row data was read and no remote change or migration was executed.

## Verified production target

- Supabase project: `Setrik` (`qeemacnpokbklmmyidet`), EU West, PostgreSQL 17, healthy at audit time.
- The local public Supabase URL points to this project.
- Production migration history contains 36 timestamped entries, ending with `20260808120000 offers_raw_moderation_contract`.
- The repository has numbered files under `sql/`, but no equivalent complete timestamped Supabase migration history. The two histories must not be treated as interchangeable.
- Approximately 99 relations were visible in the production `public` schema.

## Code-to-schema comparison

| Object used by application code | Production metadata | Reproducible from local `sql/` | Result |
| --- | --- | --- | --- |
| `offers_raw` | Present | Partial, spread across many incremental scripts | Needs baseline |
| `offers_visible` | Present view; `security_invoker` is false | Only notes/assumptions, no authoritative current definition | Missing |
| `offer_image_overrides` | Present | No complete local creation path | Missing |
| `product_editorial_overrides` | Present | No complete local creation path | Missing |
| `carts`, `cart_items` | Present | Scripts 027/034/035 overlap; 035 must not be applied blindly over 027 | Conflicting/partial |
| `shopping_plans` | Present | No complete production-equivalent definition | Missing |
| `admin_audit_log` | Present | No complete local creation path | Missing |
| `content_entries` | Present | Local 036 exists but its public policy differs from production | Drift; repair proposed in 037 |

The repository therefore cannot currently rebuild production from an empty database. A complete baseline must be generated from an approved schema-only dump, reviewed, and reconciled with migration history; it must not be guessed from code references.

## RLS, grants, views and functions

- Production `content_entries` has RLS enabled. Its only observed policy was admin-only access for `authenticated` users via membership in `admin_users`.
- Production grants on `content_entries` were limited to owner/service-role access; no table or column grants for `anon` or ordinary `authenticated` were observed. This is safer than local migration 036.
- Local migration 036 grants an unrestricted SELECT policy to `anon, authenticated`, which can expose `draft_value` and `admin_override_value` when table grants permit it.
- Prepared migration `sql/037_cms_public_content_hardening.sql` removes broad grants and exposes only published rows and explicitly public columns through a `security_invoker` view. It has not been applied remotely.
- Production `offers_visible` is a definer-context view (`security_invoker=false`). Its ownership, grants and intended RLS boundary require explicit review before a new baseline is approved.
- The observed `public.is_admin()` function is `SECURITY DEFINER`, uses a fixed `search_path`, is not executable by `public`, and is granted to `authenticated`.
- Security advisors reported 63 public tables with RLS disabled. Examples include confidence/watchlist/snapshot/canonicalisation and AI-policy runtime tables. Enabling RLS without matching policies would break callers, so this requires object-by-object ownership and access review rather than an automatic migration.
- Advisors also reported RLS-enabled tables without policies, including `admin_audit_log`, `brand_aliases`, `carts`, and `cart_items`. Some may intentionally be service-role-only; that intent must be documented and tested.

## Triggers and server-side behavior

Read-only catalog inspection confirmed production triggers for business auditing, offer image overrides, `offers_raw` category inference, and product-type generation. Their complete function bodies and dependency order are not represented by a reviewed local baseline.

## Auth and Storage

- Application callback route exists at `/auth/callback` and exchanges the OAuth code using the request origin.
- Exact production Auth Site URL and redirect allow-list were not exposed by the available read-only project metadata and remain to be verified in the Supabase dashboard.
- Storage bucket `product-types` exists and is public. No `storage.objects` policies were observed.
- Admin media upload is protected by the application admin guard and writes with the server-only service-role client. It accepts JPEG, PNG, WebP and GIF up to 6 MiB, then records metadata.
- The production bucket had no observed file-size or MIME restrictions at bucket level. Application validation is not a substitute for bucket policy; staging should test proposed restrictions before any production change.

## Required read-only baseline procedure

Run only after access is explicitly approved, against the confirmed project reference:

1. Export schema-only definitions for `public`, `auth` configuration metadata required by the app, and Storage buckets/policies. Exclude table data, users, tokens and secrets.
2. Export migration history and map every timestamped migration to the deployed objects it owns.
3. Inventory tables, views/materialized views, sequences, functions (including security mode/search path/ACL), triggers, policies, grants, indexes, extensions and enum/domain types.
4. Compare the dump with all code references and each local `sql/` file. Resolve the 027/035 shopping-list overlap explicitly.
5. Create a reviewed baseline in a disposable Supabase project and prove it can migrate from empty to current without production credentials.
6. Run RLS tests as `anon`, an ordinary authenticated user, an admin user and service role. Include negative tests for CMS drafts and admin overrides.
7. Only after that proof, establish a new forward-only migration sequence. Never rewrite an already applied migration.

## Current blockers

- Exact Cloudflare Worker/deployment/commit serving `setrik.cz` is unavailable with current read-only access.
- Production Auth Site URL and redirect allow-list are not verified.
- The repository lacks an authoritative schema-only baseline and full server-object dependency order.
- The 63 RLS-disabled relations need classification before safe remediation.

Until these are resolved, local SQL is a change proposal set, not a production disaster-recovery source.
