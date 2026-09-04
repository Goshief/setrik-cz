# Retailer logo approvals

This registry documents which retailer logo assets may be rendered by Šetřík. `src/lib/retailerBranding.ts` is the production gate; a logo must stay `pending` unless the documented official source and usage conditions support the intended use.

## Globus — approved

- Status: `approved`
- Verified: 2026-09-04
- Official media page: https://www.globus.cz/o-nas
- Official usage rules: https://a.storyblok.com/f/228091/x/7e61216ac6/pravidla-pro-pouziti-loga-globus.pdf
- Official first-party image asset used by the app: https://a.storyblok.com/f/228091/1417x1417/d1a7e3f8a7/logo_bily_podklad_bez_deskriptor.jpg/m/300x300/filters%3Afocal%28%29%3Aformat%28jpeg%29
- Scope relied on: Globus publishes a document titled “POUŽITÍ LOGA GLOBUS V MEDIÍCH”, supplies source logo files from its official media section, describes permitted logo variants and explicitly requires the logo to be used unchanged with its protective zone. The Šetřík location UI uses the official color-on-white asset solely to identify Globus stores.
- Rendering constraints: do not rotate, deform, recolor, crop, or place graphics inside the protective zone. Keep the supplied white-background asset unchanged and use `object-fit: contain`.

## Pending retailers

Albert, BILLA, Teta, Lidl, dm, ROSSMANN, Tesco, Kaufland and PENNY remain `pending`. Availability of a press/media logo alone is not treated as approval for persistent use in Šetřík until official terms or written permission clearly cover the intended identification use.
