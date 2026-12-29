# NEXT_TASK – automatické publikování všech letáků
Začni tímto souborem, respektuj MASTER_PLAN.md a AGENTS.md. Neopakuj hotové audity.

## Stav 29.12.2026
Parser PR #54 sloučen (e6e6ff9d9d1cff383d3c08056ec040939ae9b9ec). V datech: Lidl 253, Penny 48, Kaufland 32, Billa 1, Rossmann 5 schválených pozic (aktuální vydání); ostatní nejsou hotové. Není dovoleno vydávat kandidáty za publikované nabídky.
## Jediný další úkol
1. Produkční deployment READY, crony zaregistrovány a ručně spuštěny: automaticky přidaly 5 Penny a 2 Kaufland. Neopakovat stejnou dávku; napravit konkrétní důvod nízkého pokrytí zbývajících produktů. Izolovaný experiment vypočtené jednotkové ceny 42cb319254e61123e37aabfd79d90ae563dcba9a v Albert/Billa nepřidal ověřený produkt, nenasazen.
2. Albert/Billa/Penny/Kaufland/Rossmann: zbývající produktové bloky rozpoznat z originálů a jejich geometrie (přesnost názvu, cena, podmínky, balení). Neopakovat stejnou přísnou extrakci, která už dala nízké pokrytí; řešit strukturální příčinu, zachovat Lidl.
3. Globus: oficiální regionální zdroj není dostupný z build runtime, vyřešit skutečnou dostupnost a regionální platnost ve stávající čtečce; žádná celostátní cena z regionální nabídky.
4. Penny budoucí vydání: 404 vyřešena (oficiální vydavatel pojmenoval 2027 PDF jako 2026), 32/32 stran, 447 kandidátů, 14 automaticky schválených. PR #55 a #56 produkce READY; přímý PDF zůstává zachován po sync. WebP 32/32 a funkční klikání budoucího chleba živě ověřeno; dokončit zbývající produktové bloky a ostatní řetězce. Tesco a Teta: aktuální zdroj z existujícího watcheru.
5. Ověřit všechny stránky včetně prázdných, ceny a propojení offers_raw, budoucí platnost i nové vydání bez manuálního zásahu.

## Pouze relevantní soubory v leaflet-review-app
- lib/leaflet-review/catalog-queue.ts, processor.ts, printed-validation.ts, printed-block-import.ts, retailer-printed-blocks.ts, penny-product-blocks.ts, printed-raster.ts
- app/api/cron/sync-leaflet-catalog/[retailer]/route.ts, app/api/cron/verify-printed-catalog/[retailer]/route.ts, vercel.json
- lib/leaflet-review/penny-pdf-source.ts a stávající oficiální Globus adaptér, lib/leaflet-monitor/public-catalog.ts
- scripts/verify-current-catalogs.mts (pouze volitelný read-only audit, ne build), scripts/current-catalog-fixtures.json.
- Supabase leaflet_documents, leaflet_page_processing, leaflet_item_candidates, offers_raw, RPC approve_printed_leaflet_candidate. Migrace printed_offer_future_validity aplikována.
Žádný další čtecí systém, žádné placené AI služby ani změna nákupního seznamu nebo SEO v této etapě.
