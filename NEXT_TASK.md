# NEXT_TASK – Automatická čtečka všech řetězců

Priorita dle výslovného zadání uživatele: dokončit společnou automatizaci, nikoli ručně publikovat jednotlivé produkty nebo letáky. Platí MASTER_PLAN.md a AGENTS.md.

1. V leaflet-review-app využít existující parser, procesor a uložené kandidáty; zachovat funkční Lidl. Implementovat společnou frontu všech aktivních a nových letáků s adaptéry podle formátu, automatickým pokračováním, deduplikací a omezenými opakovanými pokusy.
2. Dokončit příkaz npm run leaflets:all a pravidelné spouštění v existující infrastruktuře bez nových placených služeb. Zpracovat všechny stránky, automaticky rozpoznat produktové bloky, názvy, ceny, gramáže a souřadnice. Neopakovat již dokončené kroky bez změny vstupu nebo parseru.
3. Automaticky publikovat pouze validované kandidáty přes existující schvalovací mechanismus; zachovat ruční opravy a schválené záznamy. Nejasné položky automaticky izolovat a evidovat příčinu; neopravovat je jednotlivě v chatu.
4. Integrovat klikatelnost, Supabase, katalog, cenové porovnání a SEO. Automatické regresní testy všech podporovaných řetězců, včetně nového vydání, opakovaného běhu a obnovení po chybě. Měřit pokrytí i přesnost, nezaměňovat kandidáty za publikované nabídky.
5. Ověřit produkci a aktualizovat IMPLEMENTATION_STATUS.md a tento soubor skutečnými výsledky. Zadání není hotové, dokud nový leták neprojde bez zásahu uživatele.

## Předchozí diagnostika Penny (podklady k automatickým regresím, nikoli samostatný ruční úkol)

# NEXT_TASK – Penny: správné produktové bloky a publikování
Začni tímto souborem, nikoli opakovaným pročítáním obou repozitářů. Platí MASTER_PLAN.md a AGENTS.md.

## Konkrétní vydání
- Dokument Supabase `3a543930-40c8-4c95-afeb-9b461e301b1e`, 27.–31.12.2026.
- PDF: https://files.rewe.co.at/PennyIntLeaflet/CZ/27_12_2026_silvestr_qpalym/files/assets/common/downloads/27_12_2026.pdf
- Veřejný leták: https://setrik.cz/letaky/3a543930-40c8-4c95-afeb-9b461e301b1e
- 35/35 stran a 402 kandidátů. 267 karanténa, 135 čeká, 0 schváleno.
- Strana 23 je vizuálně ověřená reklama, žádná jednotlivá cena. Neopakovat stejnou slepou extrakci. Obrázky 35/35 jsou v Supabase.

## Relevantní soubory (leaflet-review-app)
- lib/leaflet-review/extractor.ts – cenové kotvy, segmentace, výběr názvu
- lib/leaflet-review/quality-resolver.ts – ochrana před chybným názvem
- lib/leaflet-review/price-parts.ts, lib/pdf/text-words.ts – cenová a textová geometrie
- lib/leaflet-review/processor.ts – integrace, zachování existujících položek
- lib/leaflet-review/recovery-evidence.ts – bezpečná obnova
- lib/pdf/reader-webp.mjs – již funkční čtečka, neměnit bez důkazu
- Supabase leaflet_item_candidates, leaflet_documents, leaflet_page_processing; existující schvalovací RPC approve_printed_leaflet_candidate (před použitím ověřit podmínky).

## Postup
1. Získat skutečné PDF textové bloky a pozice na straně 1 a dalších reprezentativních stranách. Předešlý export z cloudového prohlížeče nebyl dostupný shellu; místo opakování použít skutečný PDF fixture z autorizovaného zdroje, nebo existující runtime/CI s read-only diagnostikou bez tajných údajů.
2. Opravit pouze prokazatelnou příčinu chybného přiřazení názvu a ceny. Zachovat přesný Lidl parser. Otestovat více cen sousedních výrobků, jednotkovou cenu, starou cenu, rozdílné gramáže.
3. Nahrát bezpečně pouze ověřený výsledek; existující záznamy neodstraňovat, nepřepisovat schválené nebo ruční opravy, deduplikovat. Vytvořit kontrolní audit.
4. Porovnat skutečné výrobky proti originálu. Automaticky schválit jen důkazně ověřené ceny, podmínky, názvy a boxy.
5. Ověřit stejný produkt v Supabase, katalogu a kliknutím v produkčním letáku. Uvést skutečný počet a přesnost, až poté pokračovat dalším řetězcem.

Předchozí pokus o OCR/opakování nevyřešil 267 chyb názvu. Příklad z DB: Bageta francouzská 125 g, 4,90 Kč, ale blok obsahuje i text sousedního listového těsta a sektu; cenu nepublikovat bez přesného přiřazení. Nezahajovat placenou službu.
