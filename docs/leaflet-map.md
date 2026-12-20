# Šetřík – mapa letáků

Nejprve zjisti ID vydání z URL. Porovnej platnost, prodejní formát a počet stran. Supermarket a hypermarket mají různé nabídky. Pro běžnou kontrolu stačí počty, chyby a změněné řádky.

- Rychlost – Goshief/leaflet-review-app na Vercelu, lib/pdf/reader-webp.mjs a backfill-reader.mjs. Ověř filtr vydání a časový limit. V Supabase leaflet-intake/reader-webp-v1/{valid_to}/{id}/ je potřeba N WebP a ready.json.
- Web – Goshief/setrik-cz na Cloudflare, src/app/letaky/[id]/page.tsx → src/lib/readerPages.ts → src/components/LeafletReader.tsx. Bez manifestu se použije PDF. Zkontroluj posun dolního okraje PDF.
- Kliknutí – src/app/api/letaky/[id]/offers/route.ts, src/lib/reviewedLeafletPage.ts a leafletEditions.json, případně samostatná edice. LeafletPins.tsx a src/lib/leafletPins.ts řeší geometrii. Samotné WebP nepřidá nabídky.
- Ceny – nabídky ve stavu ke kontrole nejsou schválené. Nezveřejňuj je automaticky. Testuj správné datum a variantu prodejny.
- Ověření – cílené testy readerPages a reviewedLeafletPage, CI a deploy na main, poté přihlášený detail. Vypisuj jen výsledek nebo konkrétní překážku.
