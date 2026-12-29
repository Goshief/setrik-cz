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
- 35/35 stran a 402 kandidátů. 266 karanténa, 135 čeká, 1 schváleno.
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

## Nejnovější ověřený výsledek
- [Parser #53](https://github.com/Goshief/leaflet-review-app/pull/53), head 0f1d293e5d602e7ecfeae8038411a93e8fc5e3fc. Skutečné PDF SHA-256 b87991e2523435bbf14d4766631d44fca2a6e165ab6b83677c56d65bd65759f0; stránka 1, 290 slov, 20 kandidátů, 1 přesná oprava. 13 regresních kontrol; finální preview READY, sloučeno 118ab24934e5160b341553cb7c1ddb7c8dc24c51, ověřit produkční alias.
- Produkt Bageta francouzská, 125 g, 4,90 Kč, jednotková 3,92 Kč/100 g, původní 7,90 Kč; vizuálně ověřen na originálu, page hash shodný s DB. Kandidát 8c8bbae6-041e-4fd7-84b6-94780599dab2, nabídka 2149, schváleno stávajícím RPC (dry run would_approve). Živý klik prokázán, detail 125 g/4,90 Kč. Další produkty nepublikovat naslepo.
- Příčina další chyby: DB safety guard vrací 4+ kandidátů názvu do karantény. Při důkazném rozlišení jediného názvu uchovávat původní návrhy v auditu a zaznamenat přesný výsledek, neobcházet trigger. Kanonická jednotka `100g` bez mezery je nezbytná pro schvalovací RPC.
- Další konkrétní krok: ověřit produkční nasazení #53; rozšířit skutečnou geometrii na bezpečné víceřádkové názvy a rozdělené gramáže (Penny strana 1: Král sýrů Hermelín 120 g 29,90 Kč, Milkeria tradiční pomazánkové 200 g 19,90 Kč, Sedlácká/Venkovská šunka 80 g 27,90 Kč), ověřit každou variantu proti obrázku, žádné záměny. Opravit recovery existujících pouze neověřených kandidátů, zachovat 2149 i Lidl. Nezahajovat placenou službu.

- Pro úsporu dalšího stahování: [uložený geometrický fixture první strany](project/fixtures/penny-20261227-page1.json) obsahuje všech 290 skutečných PDF slov, souřadnice zaokrouhlené na 0,1 pt. Nejde o nové katalogové údaje ani publikované nabídky; kontroluj proti původnímu PDF při změně vydání.


## 28.12.2026 – hromadný průchod Penny
- Skutečný PDF audit: 35/35 stran, 34 shodných textových hashů (23 reklama), 218 nalezených bloků se shodou jednotkové ceny; jeden log nešel kompletně načíst. 154 existujících neověřených kandidátů má nyní `extraction_payload.penny_aligned_block_v1` včetně přesných polí a důkazu, bez změny statusu; 96 bez varování a 58 s varováním. Ostatní bloky chybějí v kandidátech nebo mají jinou kotvu. Nepouštět hromadné schválení bez kontroly variant, podmínek a pozice.
- 6 dalších vizuálně ověřených nabídek publikováno RPC: 2150–2155; celkem 7 schválených, bageta 2149 zachována. Žádné mazání dat ani změna Lidl.
- Parser branch `fix/penny-product-block-batch` commit abbd5204746b776d2c396a9cfd9507c1d983ea3c, pouze audit a pomocná funkce, bez integrace do automatického importu; první preview error TypeScript opraven, výsledný build ještě ověřit. Produkce parseru nezměněna.
- DALŠÍ: využij již uložených 154 důkazů, nečti PDF znovu. Rozdělit varianty/podmínky, automaticky ověřovat vizuální pozice a chybějící kotvy, testy a dávkové publikování. Není hotovo.
