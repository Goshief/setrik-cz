# Public SEO architecture

Keep the main application, accounts, administration and private APIs behind verified-email authentication. Public GET/HEAD routes only.

## Delivery sequence
1. Verify the public text catalog and offer detail routes with anonymous requests, including expired and missing offers. Never publish images or internal records.
2. Build a shared server-side public projection from the approved offer source. Use the same eligibility and canonical URL rules for catalog, details and sitemap; paginate beyond the default catalog page. Exclude expired, unsafe and unverified offers from offer sitemap.
3. Introduce stable product-family pages under /nabidky/produkty/<slug> and store/product-family pages under /nabidky/obchody/<store>/<slug>. Use curated product identities, not arbitrary search queries or raw imported names. Keep pages useful between promotions; no fabricated prices or thin doorway pages.
4. Add unique Czech titles, descriptions, H1, canonical URLs, breadcrumbs and contextual links. Emit Product/Offer structured data only when supported by visible accurate content and applicable Google requirements.
5. Add route allowlist tests, anonymous HTTP smoke tests, sitemap consistency tests and Cloudflare resource checks. Keep private routes protected; do not broaden middleware to arbitrary /nabidky paths.
6. Measure non-brand impressions, clicks and query-level average position in Search Console. Track top 3 and top 10 coverage, not just indexed URL counts.

No production release until dependency fixes are persisted, CI passes and access controls are verified. Rankings are not guaranteed.
