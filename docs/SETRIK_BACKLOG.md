# Šetřík — centrální backlog a podmínky dokončení

Stav k 21. 12. 2026. Tento seznam řídí návaznost práce, nikoli nasazení.
Zdroj pravdy: main, `AGENTS.md`, `project/ledger.json`, konkrétní PR, měření a ověřené živé toky. Starší roadmapy zůstávají historickým podkladem. Každý dokončený úkol musí mít odkaz na revizi a skutečný důkaz; samotné CI není důkaz funkčnosti UI. Nepoužívat placené služby bez souhlasu.

## Výchozí stav (ověřeno 21. 12.)

- Supabase: 137 centrálních produktů, 501 vazeb obchod–produkt, 520 záznamů offers_raw, 3 106 kandidátů z letáků, 20 dokumentů, 552 cenových snapshotů, 2 654 poboček, 91 obrazových aliasů. Počty různých tabulek nejsou navzájem zaměnitelné ani počty aktivních nabídek.
- Produktové úložiště: 120 PNG / 204,7 MB, 121 WebP / 17,4 MB, všech 120 PNG má jmenovitě odpovídající WebP sourozenec. Původní PNG zachovat.
- /akce na produkci při předchozí kontrole: 159 výsledků v aktuálním výběru; chybějící fotografie, testovací označení. Homepage v kontrolované relaci obsahovala historické ukázkové položky nákupního seznamu; neprokázáno u všech uživatelů.
- Konkurenční benchmark Cenito dle vlastních údajů: 70 000+ produktů, 12 řetězců, denní aktualizace, plánování celého košíku. Nejde o přímé srovnání s počtem našich letákových nabídek.
- CI revize 7abdfcc4016244357d2fa15b70455cd3c850b805: success (run 50867224657). Samostatná verifikace produkce nutná.

## Aktuální pořadí

| ID | Priorita | Úkol | Stav | Kritérium dokončení |
|---|---|---|---|---|
| S01 | P0 | Zrychlit /akce, stabilní katalog | rozpracováno (#221–225) | Opakovat měření studeného a teplého startu na mobilu/desktopu, zaznamenat p50/p95; první skutečné výsledky bez prázdného flash, žádná degradace filtrů či bezpečnosti. |
| S02 | P0 | Integrita veřejných nabídek | ověřit | Žádná testovací/fiktivní cena v běžném katalogu; vysvětlit každý rozdíl mezi kandidáty, publikovanými nabídkami a počtem výsledků. Ukázková data izolovaná. |
| S03 | P0 | Dokončit audit bezpečnosti katalogu | otevřeno #101 | Ověřit uzavření širokých přístupů, autorizaci, limitované veřejné DTO, regresní testy; zdokumentovat neověřenou minulost. 21.12. anon SELECT na offers_visible i offer_price_snapshots zamítnut. |
| S04 | P0 | Přepnutí fotografií na WebP | oprava připravena, ověření čeká | 120/120 párů potvrzeno; všechny podporované veřejné odkazy i přímé approved PNG používají WebP; neověřené assety zůstanou beze změny; desktop/mobile a reálné přenosy ověřit na testu. |
| S05 | P0 | Jednotný centrální produkt | rozpracováno | EAN kde je dostupný; značka, varianta, gramáž, jednotka a záměnné skupiny; neduplikovat produkt, nezaměňovat balení, audit rozhodnutí. |
| S06 | P1 | Živá fronta chybějících fotografií | část existuje | Admin MissingLeafletPhotos dnes čte statický leafletEditions.json; nahradit daty aktuálního katalogu, seskupit po produktu, počty výskytů a obchody, CSV, schvalování, aktualizace po importu. |
| S07 | P1 | Automatická fotografie | plán | Nejprve vlastní úložiště; potom autorizované feedy/výrobci a vhodně licencované zdroje, evidovat původ/licenci, odlišit ilustraci od přesného výrobku. Žádné výřezy z letáků ani převzetí konkurence. |
| S08 | P1 | Automatizace importů a ceny | rozpracováno | Spolehlivý import, detekce změn a duplicit, validace cen, jednotky/ceny s kartou a platnost, měřit chybovost a ruční frontu; běžné ceny jen z povolených zdrojů. |
| S09 | P1 | Detail + cenová historie | rozpracováno | Skutečně srovnatelný produkt, aktuální obchody, ceny s kartou, jednotky, historie a zdroj/čas ověření, žádné fiktivní údaje. |
| S10 | P1 | Nákupní seznam a plánování | ověřit | Host/přihlášený, prázdný/populovaný, množství, synchronizace, 1–3 obchody, chybějící položky jasně označit; žádný falešný výpočet úspory. |
| S11 | P2 | Optimalizace nákupní trasy | plán | Vzdálenost, čas a náklady dopravy; úspora porovnává kompletní košík včetně nevyskytujících se položek. |
| S12 | P2 | Hlídání cen a notifikace | ověřit | Přihlášený tok, skutečný cenový pokles, deduplikace a souhlas s notifikací, zrušení sledování. |
| S13 | P2 | Věrnostní karty a Zrnka | ověřit | Zachovat schválený design; empty/populated vizuální důkaz u přihlášeného uživatele dle ledgeru. |
| S14 | P2 | Účtenky a Esterka | plán | OCR a korekce s uživatelem, žádné nesmyslné ceny, minimalizace osobních dat, vysvětlitelné doporučení podle ověřených cen. |
| S15 | P2 | Predikce ceny | plán podmíněný daty | Nejdřív dostatečná historie; backtest proti jednoduché baseline, nejistota odhadu, žádné záruky. |
| S16 | P2 | SEO, PWA a mobil | ověřit | Indexovatelné kanonické produktové stránky, reálné ceny, žádné testovací URL v sitemap; rychlost a funkce na mobilu. |

### Pracovní režim

Nejprve S04 (malá ověřená oprava) a S01–S03 (stabilita a důvěryhodnost), poté S05–S08 (datový základ). S09–S16 až po ověření katalogu. Nepřepisovat existující funkce bez důkazu nedostatku. UI změny nejdříve schválit náhledem dle ledgeru. Produkci neměnit automaticky; databázové zápisy a chráněné části vyžadují výslovný souhlas a ověření.

### Zjištění S04

Ve 25 řádcích offers_raw je schválený klíč současně s přímou PNG URL (banan, jablko, mandarinka, maslo, mleko — každý 5x). Resolver `approvedStorageUrlFromOffer` vracel tuto URL před použitím centralizovaného WebP mapování. Oprava omezená na známé existující katalogové objekty zachová klíče, host i důvěryhodnost. Neznámé vlastní PNG ani kandidáti se nemění. Nepotvrzeno, kolik takových řádků je aktuálně veřejně publikováno.

### Zjištění S05 (21.12.)
CI #229 revize 1201d789 prošla (run 50896458071). Read-only simulace skutečných 520 řádků pomocí projektové derivační funkce: 5 testovacích vynecháno, 20 konfliktních ponecháno k ruční kontrole, 495 návrhů chybějících odvozených polí. {"normalized_name":495,"normalized_name_canonical":495,"brand_canonical":116,"unit_base":277,"unit_base_qty":277}. Rodinné klíče pouze jako návrh, nikdy jako přesná identita. Z 495 letákových nabídek nebylo vyplněno normalized_name ani product_family_key; 0 EAN a 0 store_product_id. Podstatný vedlejší účinek: DB trigger trg_apply_product_type_image při změně normalized_name může přepsat approved_image_key, image_url, image_alt či image_source. V read-only vzorku 40 by se 19 fotografií změnilo. Nelze použít původní plošný backfill. Pouze opatrný výběr bez vedlejšího účinku, s kontrolou všech neměněných polí, pod výslovným souhlasem; ponechat ostatní k revizi. Neprovádět masové párování rodin.
