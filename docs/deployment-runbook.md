# Cloudflare Workers deployment runbook

## Production target

`GitHub main -> OpenNext build -> Cloudflare Worker setrik-cz -> setrik.cz`

The application runs on Cloudflare Workers through `@opennextjs/cloudflare`; Cloudflare Pages and Vercel are not deployment targets. Use Node.js 22 and install from `package-lock.json` with `npm ci`.

## Required gates

Run `npm run lint`, `npm test`, `npm run typecheck`, `npm run build`, and `npm run cf:build`. Do not deploy while any gate is red.

## Configuration

- `wrangler.jsonc` owns the Worker name, compatibility date/flags, assets, image binding, observability, and production-safe non-secret variables.
- Public Supabase values must be present during the OpenNext build and as Worker runtime variables/secrets.
- Store `SUPABASE_SERVICE_ROLE_KEY`, `IMPORT_SECRET`, and optional `ADMIN_EMAIL_ALLOWLIST` with Wrangler secrets. Never commit or print their values.
- Never copy production/server secrets into `.dev.vars`; OpenNext reads that file while building. Build with public values only and inject server secrets at Worker runtime.
- Keep `ALLOW_DEV_ADMIN_BYPASS=false` in production.
- Supabase Auth production Site URL is `https://setrik.cz`; allow `https://setrik.cz/auth/callback` exactly.

## Release

1. Confirm `main`, clean status, the intended GitHub remote, Node 22, and green gates.
2. Run `npm run cf:deploy` without custom-domain routes and record the deployment/version ID and workers.dev URL.
3. Smoke-test `/`, `/ping`, `/api`, `/api/health`, `/robots.txt`, `/sitemap.xml`, one real offer detail, one public product image, redirects, and response headers. Check Worker logs for durable 5xx without exposing secret values.
4. Only after workers.dev smoke passes, add the `setrik.cz/*` Worker route over the existing proxied DNS, deploy again, and repeat the smoke tests on HTTPS production.
5. Verify canonical metadata, Auth callback behavior, shopping list/plan, and admin/import authorization boundaries.

## Rollback

Record the previous and new Cloudflare deployment/version IDs before cutover. For an application regression, use Wrangler's deployment rollback to the recorded known-good version, then re-run `/`, `/api/health`, Auth callback, and image checks. A database rollback is forward-only: stop writes and prepare a reviewed compensating migration; never rewrite an applied migration.

CMS migration `037_cms_public_content_hardening.sql` remains a separately reviewed Supabase database change and is not applied by the Worker deployment.