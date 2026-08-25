# Public functionality gap priorities

This branch connects existing public functionality without changing database schema or import logic.

## Added now

- `/slevy` as a public alias for the active-offers experience.
- `/slevy/[category]` resolves human-friendly Czech category slugs against live category facets before redirecting to the filtered `/akce` view.
- `/produkt/[slug]` as a stable public alias for the existing offer detail route.
- Shared Czech-safe category slug normalization with tests.

## Next highest-impact fixes

1. Remove synthetic `Sponsored` / `Partner` placement based only on result position. Advertising labels must come from explicit backend commercial metadata.
2. Surface existing price-history reader in the public offer detail UI.
3. Add first-class category landing pages instead of redirects once category coverage is stable.
4. Add product-family/comparable-group landing pages above individual offers.
5. Add basket optimization output that trades off total price against number of stores and user preference.
6. Keep test/internal stores excluded from all public metrics and surfaces.
