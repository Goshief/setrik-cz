# Server-only RPC cutover — 2026-09-22

This branch moves the site's leaflet-list and product-image RPC reads to the server-only Supabase client/key. The `/akce` endpoint already uses a server-only key and a restricted RPC.

## Production database changes already applied
- Enabled RLS on the 31 previously unprotected ordinary tables in `public`; all 101 ordinary tables have RLS.
- `public.get_active_leaflet_offers()` now accepts *only* actual `offers_raw.source_type = 'leaflet'` rows linked to a current matching leaflet document; it no longer exposes test rows as flyer offers. It remains executable by `service_role`, not `anon` or `authenticated`.
- Revoked direct `anon` and `authenticated` EXECUTE on `public.get_active_leaflet_document(uuid)`.

## Ordered production rollout
1. Verify `SUPABASE_SERVICE_ROLE_KEY` is configured **only on the server**, never under a `NEXT_PUBLIC_` prefix. Check CI builds and deploy logs without printing the value.
2. Merge and deploy the code change; verify `/letaky`, `/api/letaky`, `/produkt/[slug]`, `/akce`, and `/api/akce/offers`. Ensure neither leaflet nor image RPC call from the site uses the publishable key.
3. **Only after step 2 passes**, run:
```sql
revoke execute on function public.get_active_leaflet_documents()
  from public, anon, authenticated;
grant execute on function public.get_active_leaflet_documents() to service_role;

revoke execute on function public.get_primary_product_image_for_offer(bigint)
  from public, anon, authenticated;
grant execute on function public.get_primary_product_image_for_offer(bigint) to service_role;

notify pgrst, 'reload schema';
```
4. Verify both functions have `has_function_privilege('anon', ..., 'EXECUTE') = false` and `has_function_privilege('authenticated', ..., 'EXECUTE') = false`; verify server calls still work.
5. Separately review `products`, `store_products`, `product_images`, `comparison_groups` and other public SELECT policies; do not blindly revoke before migrating all clients. Protect the public web API with rate limiting, bounded pagination and request monitoring. Published offers remain visible to visitors.

Do not revert the public `offers_visible` SELECT revocation to fix a broken page. Real current verified leaflet offers must be imported; test offers are not suitable substitutes.
