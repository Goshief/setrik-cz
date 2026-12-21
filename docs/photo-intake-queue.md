# S06 – fronta přípravy produktových fotografií

## 21. 12. 2026 – kontrola živého zdroje, bez zápisu

Existující admin `MissingLeafletPhotos` čte statický JSON; `/api/admin/images/offers` řeší již publikované nabídky (omezená dávka). Pro frontu přípravy fotografií je nutné pokrýt i rozpoznané, zatím neschválené položky. Ty **nejsou veřejné nabídky**.

Přímý read-only výběr z `leaflet_item_candidates` + `leaflet_documents`, s platností 21.12.2026 (item → leaflet → dokument), vazbou `approved_offer_id` na `offers_raw` a kontrolou existujícího klíče v bucketu `product-types`:

| Metrika | Počet |
|---|---:|
| Platné kandidáty | 2848 |
| Schválené | 28 |
| Nezkontrolované | 1346 |
| Karanténa | 1474 |
| Bez použitelného názvu (oddělit do OCR fronty) | 929 |
| Pojmenované výskyty | 1919 |
| Přesné skupiny názvu, značky, varianty a balení | 1785 |
| Skupiny s nevyřešenou vazbou na fotografii | 1784 |
| Výskyty s existujícím schváleným klíčem | 2 |
| Návrh vlastní ilustrace pomocí stávajícího resolveru | 408 |
| Bez návrhu vlastní ilustrace | 1509 |

Schválený klíč značí existující soubor, nikoli nově posouzenou fotografickou přesnost. „Bez návrhu“ neznamená, že fotografie neexistuje (nebyl prohledán každý výrobce/externí zdroj ani všechny registry). Údaj je časový snímek, nikoli automatická fronta publikovaných nabídek. Počty výskytů nelze zaměňovat za počet unikátních produktů.

## Příprava implementace

`src/lib/photoIntakeQueue.ts` seskupuje pouze živě vybrané kandidáty předané volajícím, zachovává rozdíly v značce, variantě, balení, deduplikuje ID a rozlišuje existující klíč, návrh ilustrace a nevyřešenou vazbu. Vstupní výběr platnosti a autorizaci musí řešit server, nikoli helper. Testy pokrývají rozdíly balení, duplicitní a bezejmenné řádky, existenci souboru a absenci implicitního schválení.

## Návrh navazujícího admin UI (čeká na souhlas s náhledem)

Zachovat existující admin styl, nebudovat paralelní správu obrázků.
- Souhrn: skupiny k řešení, návrhy vlastní ilustrace, čeká na kontrolu položky, bez názvu (odkaz do OCR kontroly).
- Tabulka: výrobek, značka/varianta/balení, obchody, výskyty, stav položky, návrh fotografie, zdrojový leták/strana; vyhledávání a stavový filtr; řazení podle četnosti; CSV stejného filtrovaného výběru.
- Důvěryhodnost: pouze interní schválené fotografie; obecný typ viditelně označený jako ilustrace. Žádné výřezy z letáků, automatické použití cizí fotografie ani zápis bez schválení.
- Budoucí serverový endpoint: stávající admin guard, allowlisted datové položky, omezené stránkování, žádné veřejné API, privátní no-store, žádná změna RLS. Chybový stav oddělit od prázdné fronty. Při větším objemu členit přípravu/stránkování, nikoli přenášet celý katalog do prohlížeče.
- Před připojením UI: schválení náhledu, test přihlášeného i nepřihlášeného přístupu, test prázdné a zaplněné fronty, skutečné vizuální ověření desktop/mobile.

Tento PR je čistě příprava datové vrstvy, žádná nová API ani UI, žádné změny databáze. Živý CSV výstup byl vytvořen odděleně bez ukládání produkčních dat do Git.
