# Šetřík letáky: CDN cover rail and R2 cutover

## What ships in this PR

- `/letaky` becomes a responsive horizontal strip of full cover thumbnails (Cenito-like visual pattern, independent implementation).
- Homepage no longer hides two of the three BILLA editions by deduplicating on retailer.
- An **empty** `src/data/leafletsR2Manifest.json` is committed deliberately: it does not claim that R2 already stores PDFs.
- An authenticated export script migrates currently valid cover images and original PDFs to an already configured R2 bucket and emits a static manifest.
- Once the real exported manifest is committed and deployed, the public list/detail pages use it **without a catalog Supabase query**, and the cover/PDF URLs point to R2. Date validation remains enforced at runtime. API `/api/letaky/[id]/file` and `/api/letaky/[id]/cover` still retain the old Supabase behavior for old links and should be cut over/retired separately after verification.

## One-time Cloudflare setup (not provisioned by this PR)

1. Create a dedicated R2 bucket, e.g. `setrik-letaky`, and a public CDN custom domain, e.g. `letaky.setrik.cz`, attached to that bucket. Configure domain/DNS and verify TLS. Public only for intentionally published cover/PDF exports; keep Supabase intake and unpublished content private.
2. Authenticate Wrangler locally with permissions to write that bucket. Do not add Wrangler/R2 write secrets to `NEXT_PUBLIC_*`, git, browser bundles or public Worker variables.
3. On a trusted admin machine with Node 22 and project dependencies installed, set privately:
   - `SUPABASE_URL` — existing Supabase project URL
   - `SUPABASE_SERVICE_ROLE_KEY` — existing **secret**, never pasted into issues/logs
   - `LEAFLETS_R2_BUCKET=setrik-letaky`
   - `LEAFLETS_R2_PUBLIC_BASE_URL=https://letaky.setrik.cz/`
   - `LEAFLETS_EXPORT_RETAILER=billa` (default first batch; use `all` later for all retailers)
4. Run `npm run leaflets:r2:export`. It downloads the current PDFs/covers using the admin key, uploads objects using Wrangler `--remote`, and only writes the new manifest after **all** uploads succeed. Nothing executes during visitors' requests.
5. Verify that all 3 current BILLA entries have working public `cover_url` and `pdf_url` (the first batch may differ after their validity ends). Open a PDF in a browser, check correct first-page images and periods; inspect generated manifest for non-secret public HTTPS URLs only.
6. Commit the generated JSON in a separate reviewed change and deploy. Smoke-test `/letaky`, `/letaky?retailer=billa`, each detail page and homepage; observe that public list calls no longer hit Supabase. Do not disable old storage APIs until all prior links are accounted for.

### Weekly refresh / expiry

The export is a **snapshot**, not an automatic crawler. Re-run whenever verified leaflet PDFs/cover files change; commit and deploy a new manifest. Expired rows are filtered at render time even with a stale manifest. A stale manifest cannot invent newly uploaded leaflets — set up an authorized scheduled ingestion/export/deploy workflow separately when billing and deployment access work. Do not manufacture validity dates or reuse an expired leaflet as current.

### Important limitations

- No Cloudflare R2 management tool or bucket credentials are available in this conversation; code and the export command are ready, but no files have yet moved. The default empty manifest preserves the original Supabase path.
- PR #115 changes `src/lib/loadActiveLeaflets.ts` to a server-only Supabase client. Reconcile both edits before merging, preserving its private service-role reader in fallback mode; **do not** revoke `get_active_leaflet_documents()` until the production release is verified.
- GitHub Actions account billing blocked prior PR checks. Passing tests/build and a Cloudflare preview are still required before production deploy.
- USB/external storage is an optional backup, never the origin for a public live site.
