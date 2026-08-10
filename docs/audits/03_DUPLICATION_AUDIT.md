# 03 — Audit duplicit projektu Šetřík

Datum auditu: 2026-07-20  
Režim: pouze analýza; bez mazání, slučování, refaktoru, změny API nebo databáze  
Repozitář: `Goshief/setrik-`

## 1. Executive summary

Souhrnná tabulka obsahuje **21 hlavních skupin duplicit nebo překryvů odpovědnosti**: **A: 2, B: 10, C: 5, D: 4**. Detailní kapitoly navíc rozepisují podnálezy, které nelze poctivě počítat jako další nezávislé implementace (například přesná CSS kopie uvnitř jinak rozdílných admin rout, env odchylka uvnitř Supabase klientů a historické helpery). Každý takový podnález má vlastní klasifikaci v příslušné kapitole.

Největší riziko není prostý počet kopií, ale rozdílné chování aktivních implementací:

- `fetchOffersForHome` může při prázdném `offers_visible` přejít na `offers_raw` a `fetchOffersForUserFeed` může při vyfiltrování všech řádků vrátit původní raw vstup. Tím existují tři cesty s různou publikační zárukou.
- `HledaniOfferCards`, `HledaniResultsDeck` a `HomeOfferCarousel` mapují stejnou nabídku do podobné karty, ale používají rozdílné rozložení, filtrování, CTA a zčásti zkopírované helpery. První dvě komponenty jsou aktivní větve jednoho `HomeFeedView`.
- Cena se v aktivním UI formátuje nejméně čtyřmi způsoby. `formatPrice` vrací vždy dvě desetinná místa s tečkou (`79.00`), zatímco lokální `Intl.NumberFormat` helpery vracejí českou čárku a někdy cenu zaokrouhlují na celé Kč.
- Parser má dvě aktivní OCR API routy nad stejným `extractWordsFromImageBuffer` + `runOcrPipeline` a dvě prompt API routy s prakticky stejným `POST`, ale odlišným response shape.
- `/nabidkova-karta` má současně redirect v `next.config.ts` a vlastní filesystem route. Cíl je nakonec stejný, ale počet hopů a permanentnost se liší.

Nejčistší přesné kopie jsou:

1. `parser/leaflet-review-app/app/history/page.tsx` a nepoužívaný `components/history/local-history-view.tsx` — stejný SHA-256 `79C6FAE5…`, 710 řádků.
2. CSS moduly obou root admin duplicate reportů — stejný SHA-256 `A92B64E6…`.
3. Opakované `round2` s totožným vzorcem v pěti root modulech.

### Rozsah a důkaz stáří

Lokální `.git` není použitelný (`fatal: not a git repository`). GitHub potvrzuje default branch `main` na commitu `80764ea` z 2026-06-25; lokální snapshot obsahuje změny s časy až 2026-07-19. „Novější“ níže proto znamená pořadí doložené vzdáleným `main`, lokálním časem souboru a architektonickými vazbami, ne úplnou file-level Git historii. Parserový strom na vzdáleném `main` není, takže u čistě parserových dvojic je přesné commitové pořadí označeno jako neověřitelné.

### Stav testovací baseline

`npm test` dne 2026-07-20 spustil 239 testů: **238 prošlo, 1 selhal**. Selhává `src/lib/sortOffersForFeed.test.ts` v očekávání pořadí `savings_desc`: očekává `1,2,3`, runtime vrací `3,1,2`. Fixture nemá platnost nabídky, zatímco novější `savingsVersusReferenceKc` → `resolveOfferPrice` považuje neznámou platnost za veřejně nepoužitelnou a vrací nulovou úsporu; sort proto zachová vstupní pořadí. To je konkrétní důkaz driftu mezi starším testem řazení a novějším cenovým kontraktem. Audit test neopravuje, ale zohledňuje jej v prvním doporučeném úkolu.

## 2. Nejzávažnější duplicity

### 2.1 Dvojitý raw fallback obchází jednu publikační odpovědnost — C

Soubory a funkce:

- `src/lib/fetchOffersVisible.ts` — `fetchOffersForHome`, `fetchOffersRawFallback`;
- `src/lib/fetchOffersUserFeed.ts` — `fetchOffersForUserFeed`, `runUserFacingOfferPipeline` a větev `using_raw_fallback_for_ui`;
- `src/lib/loadHomeOffersFeed.ts` — aktivní orchestrátor;
- konzumenti: `src/app/HomeFeedView.tsx`, `src/app/muj-nakupni-seznam/page.tsx`, `src/app/moznosti-reseni/page.tsx`, `src/app/api/offers/export/route.ts`.

`fetchOffersForHome` nejprve čte `offers_visible`, ale nula řádků aktivuje čtení `offers_raw`. Následující `fetchOffersForUserFeed` raw řádky zpracuje kanonickou pipeline; pokud však pipeline vrátí nulu, vrátí původní `raw` bez filtrování. Implementace se tedy nechovají stejně a druhý fallback může obnovit právě řádky, které pipeline zablokovala jako expirované, nepovolené nebo duplicitní.

Aktivní jsou obě vrstvy a obě mají více konzumentů. Novější je lokálně `fetchOffersVisible.ts` (2026-07-19); `fetchOffersUserFeed.ts` má čas 2026-03-30. Pipeline má dobré unit testy (`src/domain/offers/{pipeline,guards,dedupe}.test.ts`), ale chybí integrační test fallbacku. Současné architektuře odpovídá `fetchOffersForUserFeed` pouze ve větvi, která vždy zachová výsledek `runUserFacingOfferPipeline`.

Riziko sjednocení je vysoké: prázdný feed může být dnes provozně maskován raw fallbackem. Doporučený vítěz je kontrakt `fetchOffersForUserFeed` + `runUserFacingOfferPipeline`; případný fallback musí vrátit data se stejnými publikačními pravidly. Po sjednocení lze odstranit větev `using_raw_fallback_for_ui`; `offers_raw` schema fallback lze ponechat jen tehdy, projde-li vždy pipeline. Před změnou jsou nutné testy pro: prázdné view, raw řádky všechny blokované, smíšené aktivní/expirované řádky, strict/legacy mód, deduplikaci a CSV export.

### 2.2 Tři aktivní offer-card implementace a jedna historická — B/D

Soubory:

- `src/app/HledaniOfferCards.tsx` — aktivní pro `/hledani` bez dotazu a další non-full-chrome větev;
- `src/app/HledaniResultsDeck.tsx` — aktivní pro `/hledani?q=…`;
- `src/app/HomeOfferCarousel.tsx` — aktivní homepage;
- `src/components/prehled/ProductCard.tsx` + `.module.css` — pouze vlastní render test, bez produkčního importu;
- společné mapování: `@/lib/mapOfferToProductCard` a typ `@/components/prehled/types`.

První dvě komponenty kopírují `formatKcWhole`, `statusClass`, `statusEmojiLabel`, `hintForStatus`, `storeLocalityLine`, výběr/watchlist a sticky CTA. `HledaniResultsDeck` navíc filtruje kartu/čas a renderuje top/sponsored/partner/negative varianty; `HledaniOfferCards` vkládá Esterku po každé čtvrté kartě. `HomeOfferCarousel` kopíruje cenu, počet dnů a store/locality logiku, ale má horizontální carousel. Nejsou behaviorálně zaměnitelné.

Všechny tři aktivní implementace mají právě jednoho produkčního rodiče (`HomeFeedView`), ale jsou to různé větve téhož stromu. `HomeOfferCarousel` má přímý test; `HledaniOfferCards` ani `HledaniResultsDeck` přímý render/interaction test nemají. `ProductCard` má test, ale není v runtime. Na vzdáleném `main` existují všechny tři aktivní komponenty; lokální `HomeOfferCarousel` byl upraven 2026-07-14, oba hledací soubory mají stejný lokální čas 2026-04-11. Současné architektuře nejlépe odpovídá `HledaniResultsDeck`, protože používá nové filtry a full-chrome `/hledani`; `ProductCard` je historická implementace.

Pro aktivní dvojici platí B, pro `ProductCard` D. Po sjednocení lze odstranit zkopírovanou compact-row větev z `HledaniOfferCards` a historický `ProductCard` s CSS/testem až po potvrzení, že není plánován návrat `/prehled`. Před změnou jsou nutné parity testy prázdného seznamu, buy/wait/not-worth, loyalty, výběru, přidání do seznamu, watchlistu, detail URL, obrázkového fallbacku a zachování Esterka/ad slotů.

### 2.3 Dvě cenové architektury uvnitř `priceModel.ts` — C

Soubory a symboly:

- `src/domain/offers/priceModel.ts` — nový `resolveOfferPrice` a starší `resolveDisplayPriceModel`;
- `src/lib/mapOfferToProductCard.ts` — používá `resolveOfferPrice`;
- `src/lib/shoppingListOfferBestPrice.ts` — používá `resolveOfferPrice` pro shopping/comparison;
- `src/domain/offers/recommendation.ts` — stále používá `resolveDisplayPriceModel`;
- historické paralely bez runtime volajícího: `src/lib/offerPriceBreakdown.ts`, `src/lib/savingsFromProductCard.ts`.

`resolveOfferPrice` řeší kontext, validitu, corrected/sale/loyalty role, blokace a úsporu. `resolveDisplayPriceModel` řeší jen display a jinou prioritu polí; například začíná `price_total`, zatímco nový resolver umí `price_corrected_total` a blokované/anomální ceny. Obě funkce mají testy ve stejném `priceModel.test.ts`, ale jen nový resolver odpovídá lokální architektuře z 2026-07-16 a má více runtime konzumentů.

Vítězem má být `resolveOfferPrice`. Riziko je vysoké kvůli změně recommendation statusů a loyalty interpretace, proto C. Po sjednocení lze odstranit `resolveDisplayPriceModel`, typy `ResolvedDisplayPrice`/`PriceRole` a následně mrtvé `offerPriceBreakdown.ts` a `savingsFromProductCard.ts`. Před změnou je nutná parametrická parity matice pro corrected/total/standard/after-sale/loyalty, chybějící datum, future/expired, anomaly flags a všechny recommendation reason codes.

### 2.4 Dvojí vyhledávací dotaz se liší v tom, co „hledání“ znamená — C

Soubory:

- výsledky: `src/lib/fetchOffersVisible.ts` → `buildOffersQuery`/`fetchOffersForHome`;
- autocomplete: `src/app/api/search/suggestions/route.ts` → `buildSearchSuggestions` z `@/lib/searchSuggestions`;
- společné čištění: `@/lib/offerSearch#sanitizeOfferSearchInput`;
- klient: `@/components/SearchAutocompleteInput`, sdílený v `HomeSearchOnly` a `HledaniSearchBar`.

Výsledkový dotaz hledá v `extracted_name` a `normalized_name` a má fallback jen na `extracted_name`/`offers_raw`. Suggestion route hledá navíc v `brand` a `brand_canonical`, deduplikuje na product identity a limituje 32→8. Suggestion proto může nabídnout položku, kterou následná stránka pro stejný text nenajde. Suggestion cesta je lokálně novější (2026-07-14/19), ale `fetchOffersVisible` má více konzumentů a je zdrojem skutečných výsledků. Testy pokrývají builder/client suggestions, ne paritu s výsledky.

Rozhodnutí, zda má brand být součástí hlavního search kontraktu, je produktově-architektonické; proto C. Doporučený vítěz pro význam dotazu je `fetchOffersForHome`; autocomplete musí pouze rozšířit prezentaci, ne měnit množinu shod. Po sjednocení lze odstranit ručně zapsaný PostgREST `.or(...)` z route. Nutné testy: escapování `%_\`, diakritika, brand-only match, normalized fallback, duplicate family, 503 a shoda suggestion click → neprázdné výsledky.

### 2.5 Parser: dvě OCR API routy nad stejným jádrem — B

- `parser/leaflet-review-app/app/api/ocr-lidl-page/route.ts`;
- `parser/leaflet-review-app/app/api/extract/route.ts`;
- společné importy `@/lib/ocr#extractWordsFromImageBuffer` a `runOcrPipeline`;
- oba aktivně volá `app/review/page.tsx` podle `extractMode`.

Obě routy opakují multipart parsing, MIME guard, `page_no`, `source_url`, buffer, OCR a téměř stejný JSON. Rozdíly: `/api/extract` umí `intake_id`, nemá explicitní size limit a balí chyby do `{ok:false}`; `/api/ocr-lidl-page` přijímá jen file, má limit 25 MB a jiné error body. Obě mají stejný lokální čas 2026-03-26 a nemají přímý route kontraktní test. Doporučeným vítězem je širší `/api/extract` kontrakt, ale veřejná `/api/ocr-lidl-page` musí dočasně zůstat kompatibilní. Po sjednocení lze odstranit její duplikované tělo, nikoli nutně route. Testy: file/intake, MIME, 25MB hranice, page number, OCR error a přesný response shape obou URL.

## 3. Souhrnná tabulka

| Odpovědnost | Implementace A | Implementace B | Aktivní použití | Rozdíly | Riziko | Doporučený vítěz |
|---|---|---|---|---|---|---|
| Historie parseru | `app/history/page.tsx` | `components/history/local-history-view.tsx` | A route aktivní; B bez importu | Žádné, shodný hash | **A** nízké | `app/history/page.tsx` |
| Admin duplicate report UI/CSS | `admin/duplicate-report/*` | `admin/duplicate-between-imports/*` | Obě filesystem routy aktivní | B má `import_count` a jiný view; CSS přesně stejné | **B** střední | B jako cílová šablona, oba datové reporty zachovat |
| Hledací offer cards | `HledaniOfferCards` | `HledaniResultsDeck` | Obě větve `HomeFeedView` | Deck má filtry/speciální karty; Cards Esterka inserty | **B** střední | `HledaniResultsDeck` |
| Homepage offer card | `HomeOfferCarousel` | hledací card komponenty | Vše aktivní | Carousel vs list/deck, jiná CTA | **B** střední | mapování `mapOfferToProductCard`; UI varianty zachovat |
| Historická product card | `components/prehled/ProductCard` | aktivní karty v `src/app` | A pouze test; B runtime | Jiný layout a price labels | **D** | aktivní karty přes `mapOfferToProductCard` |
| Formát Kč | `offerDisplay#formatPrice` + 3× `formatKcWhole` | lokální `Intl.NumberFormat` helpery v detailu, listu, řešeních a staré kartě | Obě skupiny aktivní | `79.00 Kč` vs `79 Kč`/`79,5 Kč`; celé vs 2 desetiny | **B** vysoké UI | české Intl chování; existující sdílený vstup `offerDisplay` |
| Dny do začátku | `nabidkaDetailHelpers#daysUntilValidFrom` | lokální kopie v `HomeOfferCarousel` a `HledaniResultsDeck` | Vše aktivní | Helper validuje YMD; lokální verze parsují libovolný `Date` string | **B** střední | `@/lib/nabidkaDetailHelpers#daysUntilValidFrom` |
| Zaokrouhlení na 2 místa | `parsePrice#round2` | lokální `round2` ve 4 modulech | Sdílený i lokální aktivní; část souborů historická | Prakticky stejné | **A** nízké | `@/lib/parsePrice#round2` |
| Parser datum+čas | `product-card-view-model#formatIsoDateTimeCs` | `fmt/fmtDateTime/fmtTime` ve 4 komponentách | Všechny komponenty aktivní | invalid datum vrací raw vs `—`; try/catch nezachytí Invalid Date | **B** střední | `formatIsoDateTimeCs` po zpřesnění kontraktu |
| Cena/úspora | `priceModel#resolveOfferPrice` | `resolveDisplayPriceModel`, `offerPriceBreakdown`, `savingsFromProductCard` | Nový resolver více konzumentů; starý 1; dva moduly bez runtime | Role, validita, blokace a loyalty se liší | **C** vysoké | `resolveOfferPrice` |
| Načtení user feedu | `offers_visible` + user pipeline | `offers_raw` a raw-if-filtered-all fallbacky | Vše aktivní | Jiná publikační záruka | **C** vysoké | vždy `fetchOffersForUserFeed` + pipeline |
| Search výsledky/suggestions | `fetchOffersVisible` | suggestions API/query | Obě aktivní | brand match jen suggestions, různé limity/dedupe | **C** vysoké | výsledkový kontrakt `fetchOffersForHome` |
| Root Supabase anon klient | `supabaseClient#getSupabase` | `supabase/browser#createBrowserSupabaseClient` | A data/API + config; B auth/hooks | A singleton bez cookie auth, B cookie session a nový klient | **D** runtime | oba, s jasnou hranicí data vs authenticated browser |
| Server cookie Supabase | `supabase/server` | `supabase/middleware` + auth callback inline klient | Vše aktivní | Next cookie store vs request/response refresh vs OAuth redirect | **D** runtime | neslučovat klienty; pouze držet společnou env logiku |
| Service-role klient root | inline v `/api/import` | inline v `/api/import/last`; script má třetí variantu | Obě API aktivní, script ruční | API dvojice shodná; script dovolí anon fallback | **B** bezpečnostní | konfigurace z `/api/import` (service-role only) |
| Parser prompt API | `/api/parser-prompt` | `/api/parser-prompts` | singular 2 UI calls; plural 1 UI call | téměř stejný POST, jiný response shape; GET item vs collection | **C** veřejné API | plural collection kontrakt, singular kompatibilní adapter |
| Parser OCR | `/api/extract` | `/api/ocr-lidl-page` | Obě aktivní v review | intake, limit a error shape | **B** | `/api/extract` |
| Import pipeline | root `runImportBatch` | parser `mapOffersForImportRun` + PG bulk insert | Root API vs parser commit | Supabase sekvenční/classify vs review status/PG bulk; shared row builder | **D** runtime | `buildOffersRawInsertRow` jako společný datový kontrakt, oba adaptéry ponechat |
| Parser produktové typy | `LidlPageOffer`/`ReviewOfferRow` | `BatchProductCardSource`, `OfferRawInsert`, quarantine DTO | Vše aktivní v různých fázích | nullability, IDs, image a persistence pole | **C** typové | `LidlPageOffer` pro extraction + `OffersRawInsertRow` pro DB; žádný univerzální typ |
| Redirect `/nabidkova-karta` | `next.config.ts` → `/mapa` | route page → `/muj-nakupni-seznam` | Config pravděpodobně routu předbíhá; route je filesystem entry | 2 hop/permanent chain vs 1 hop/temporary | **B** SEO | přímý redirect na kanonickou route; zachovat jednu autoritu |
| Env šablona | `.env.example` | `env.example` | README odkazuje `env.example`; oba soubory existují | pipeline mode jen A; site/import/service-role jen B; prázdné vs vzorové hodnoty | **B** konfigurace | `env.example` po doplnění pipeline mode |

## 4. Přesné duplicity

### 4.1 Parser history — A

`parser/leaflet-review-app/app/history/page.tsx` a `parser/leaflet-review-app/components/history/local-history-view.tsx` mají stejný obsah i SHA-256. Aktivní je route podle App Routeru; komponenta nemá import. Route má lokálně novější timestamp (2026-04-11 vs 2026-04-06), test pro samotnou history route nebyl nalezen. Cílem je route; po budoucím sjednocení lze odstranit pouze komponentovou kopii. Předtím stačí import scan, parser typecheck a smoke `/history` se storage daty i bez nich.

### 4.2 Admin duplicate CSS — A pro CSS, B pro stránky

`src/app/admin/duplicate-report/page.module.css` a `src/app/admin/duplicate-between-imports/page.module.css` mají shodný hash. Oba mají právě jednoho aktivního importéra a žádný test. Stránky samy jsou z velké části kopie, ale čtou rozdílná view a druhá ukazuje `import_count`; jejich datová odpovědnost se nemá odstranit. Novější a informačně bohatší je `duplicate-between-imports/page.tsx` (2026-07-14 09:42 vs 09:39). Po sjednocení lze odstranit jednu CSS kopii a duplikovaný shell/tabulkový renderer, nikoli report route ani DB view. Nutný render test obou datových tvarů, prázdného stavu, Supabase erroru a admin guardu.

### 4.3 `round2` — A

Stejný výraz `Math.round(n * 100) / 100` je v:

- `src/lib/parsePrice.ts#round2` — exportovaný a používaný novou price architekturou;
- `src/lib/estimateShoppingListSavings.ts#round2`;
- `src/lib/shoppingListScenarios.ts#round2`;
- `src/lib/savingsFromProductCard.ts#round2`;
- `src/lib/fetchOfferPriceStatsBatch.ts#round2`.

Vítěz je existující `@/lib/parsePrice#round2`. Chování je shodné pro běžná finite čísla; žádná implementace explicitně neřeší `NaN`/Infinity. Aktivní shopping moduly mají scénářové testy, historické moduly ne. Po sjednocení lze odstranit čtyři lokální deklarace. Před změnou stačí test záporné hodnoty, půl-centové hranice, `NaN` a Infinity a spuštění shopping scénářů.

## 5. Funkční duplicity

### 5.1 Formátování měny — B

Aktivní implementace:

- `src/lib/offerDisplay.ts#formatPrice`: `toFixed(2)`, bez locale a bez měny;
- `HomeOfferCarousel`, `HledaniOfferCards`, `HledaniResultsDeck`: `${formatPrice(n)} Kč`;
- `HledaniDetailDrawer#formatKc`, `HomeShoppingListPanel#formatKc`, `ShoppingListClient#formatKcDetailed`: české Intl, 0–2 desetiny;
- `ShoppingListClient#formatKc` a `MoznostiReseniClient#formatKc`: celé Kč;
- `components/prehled/ProductCard#formatKc`: české Intl 0–2, ale komponenta je test-only;
- parser `product-card-view-model#formatPriceLine`: české Intl 0–2 + `CZK`.

Nejde jen o kopii: stejná hodnota může být `79.00 Kč`, `79 Kč`, `79,5 Kč` nebo po zaokrouhlení `80 Kč`. Nejvíce aktivních uživatelů má řetězec přes `formatPrice`; kvalitnější prezentační chování má Intl varianta a parser ji má přímo otestovanou. Současná root architektura již umisťuje display helpery do `offerDisplay.ts`, proto cílová odpovědnost patří tam, avšak s českou Intl semantikou a odděleným explicitním whole-Kč režimem. Po sjednocení lze odstranit nejméně osm lokálních helperů. Nutné snapshot/DOM testy pro 0, 12, 12.5, 12.55, 12.999, zápornou/neplatnou hodnotu a texty ve všech třech aktivních card variantách.

### 5.2 Dny do platnosti — B

`@/lib/nabidkaDetailHelpers#daysUntilValidFrom` je aktivně importován detailem. Téměř stejná lokální funkce je v `HomeOfferCarousel` a `HledaniResultsDeck`; navíc `isSoonOffer` v decku znovu počítá stejný rozdíl a aplikuje `<= 7`. Sdílený helper nejprve používá deterministický `parseOfferDateYmd`, lokální kopie `new Date(String(vf))`. Cílem je existující helper, lokální kopie lze odstranit. Testy musí zamrazit čas a pokrýt timezone Europe/Prague, timestamp s offsetem, invalid datum, dnes, zítra, 7 a 8 dní.

### 5.3 Parser datum+čas — B

`formatIsoDateTimeCs` existuje v `lib/review/product-card-view-model.ts`, ale `components/batches/batches-client.tsx`, `components/product-types/generation-requests-panel.tsx`, `components/quarantine/quarantine-client.tsx` a `components/dashboard/diagnostics-panel.tsx` mají vlastní `fmt*`; další inline volání jsou v dashboardu a history. `try/catch` varianty jsou navíc klamné: `new Date("x")` nevyhodí, ale vrátí `Invalid Date`, zatímco diagnostics vrací `—` a canonical helper raw string. Cílem je existující `formatIsoDateTimeCs` až po rozhodnutí invalid-input kontraktu. Je testován jen nepřímo product-card skriptem; chybí timezone/invalid testy.

### 5.4 Root service-role klient — B

`src/app/api/import/route.ts` a `src/app/api/import/last/route.ts` opakují URL, trim service-role key a `createClient(..., {auth:{persistSession:false,autoRefreshToken:false}})`. `scripts/backfill-offers-raw.ts#getSupabase` je třetí varianta, která může spadnout na anon key. První dvě jsou behaviorálně stejné a aktivní; import route má nulový fallback a je bezpečnější cílový kontrakt. Parserový `lib/supabase/admin.ts#getSupabaseAdmin` řeší totéž pro jinou aplikaci a nesmí se přímo sloučit přes runtime hranici. Před změnou testy missing URL/key, whitespace key, explicitní zákaz anon fallbacku v API a zachování admin-cookie větve `/api/import/last`.

### 5.5 Admin editační formuláře — D

`parser/.../components/review/edit-product-sheet.tsx` a edit modal uvnitř `components/batches/batch-items-table-editor.tsx` editují `extracted_name`, ceny, balení a poznámku. První mění jen session `ReviewOfferRow`; druhý validuje, volá `/api/batches/item`, pracuje i s daty platnosti, kategorií, značkou a image stavem. Oba jsou aktivní; batch editor má dva produkční rodiče a rozsáhlé route/action testy, session editor nemá přímý test. Jde o záměrně rozdílné persistence podmínky, proto D: neslučovat celé formuláře. Cílovým behaviorálním kontraktem pro persistovaná data je batch `item-update` logika; po případném sjednocení lze sdílet pouze field parsing/validation a odstranit duplicitní `parseFloat(...replace(",","."))`, ne jeden z formulářů. Nejdřív test session vs persisted save, null/unknown balení, loyalty invariant a invalidní čísla.

## 6. Datové duplicity

### 6.1 Importní cesty — D

Root cesta `src/lib/importOffers.ts#runImportBatch` zapisuje přes Supabase sekvenčně a klasifikuje `classifyImportProduct`. Parser cesta `parser/.../lib/import-run/map-offers.ts#mapOffersForImportRun` interpretuje review status a `import-run.ts` zapisuje transakčně/bulk přes `pg`. Obě jsou aktivní v jiném runtime a nemají stejné quarantine důvody ani transakční chování. To se nyní správně částečně sbíhá v `src/lib/buildOffersRawInsertRow.ts`; `src/lib/importPipelineParity.test.ts` ověřuje shodný raw řádek v obou cestách. Aktuálně novější jsou oba adaptery z 2026-07-19 a odpovídají architektuře. D: neslučovat runtime adaptéry. Vítězem společné transformace je `buildOffersRawInsertRow`; odstranit lze jen budoucí lokální derivace, ne `runImportBatch` ani `mapOffersForImportRun`. Zachovat parity test a doplnit karanténu, partial failure, transaction rollback a image fields.

### 6.2 Homepage storage preview mění pořadí stejných dat — B

`HomeFeedView` po `loadHomeOffersFeed` volá na prázdné homepage `buildHomepageVerifiedStoragePreview`, které znovu identifikuje produkty, vybere maximálně šest typů, odstraní stejné identity z tailu a předsadí je. Je to druhé řazení/deduplikace vedle `sortOffersForFeedMode` a `runUserFacingOfferPipeline`. Implementace nepřidává mock data, ale mění význam zvoleného sortu a pořadí feedu. Je aktivní jen na homepage, novější (testy z července) a dobře unit-testovaná; jde proto o B, nikoli dead code. Cílový vítěz pro obecné pořadí je `sortOffersForFeedMode`; preview může zůstat jen jako explicitní homepage merchandising krok. Před odstraněním překryvu testovat zachování všech IDs, product identity, sort po prvních šesti pozicích a nulové/rozbité image URL.

## 7. UI duplicity

Kromě card skupiny z §2.2 jsou překryvy:

- `src/app/HomeFeedFallback.tsx` a `src/app/loading.tsx` oba zobrazují loading celé hlavní oblasti. Jsou aktivní v odlišné úrovni App Routeru (lokální Suspense vs globální segment loading) a vizuálně se liší. **D** — záměrná runtime duplicita; neslučovat bez streamovacího testu. Homepage fallback je novější vizuální kontrakt, globální loading zůstává generický.
- Root admin stránky opakují `page/container/header/badge/title/subtitle/adminNav`; nejpřesnější kopie je mezi duplicate reporty. Vítězem šablony je novější `duplicate-between-imports/page.tsx`, ale samostatné datové routy zůstávají.
- Parser `ProductReviewCard`, `FullProductCard` a quarantine/batch wrappery nejsou duplicitní celé karty: používají společný `ProductDetailsSection` a `ProductCardVm`. Audit je proto neoznačuje k odstranění. Je to již cílový vzor, na rozdíl od root card větví.

## 8. Typové duplicity

### 8.1 Offer typy mezi extraction, review a persistence — C

Konkrétní typy:

- root user DTO `src/lib/offerDisplay.ts#OfferRow`;
- parser extraction schema `lib/lidl-parser/lidl-page-offer.ts#LidlPageOffer`;
- parser UI intersection `components/review/offers-table.tsx#ReviewOfferRow`;
- batch UI `lib/product/map-batch-item-to-product-card-vm.ts#BatchProductCardSource`;
- persistence `src/lib/buildOffersRawInsertRow.ts#OffersRawInsertRow` a parser `import-run.ts#OfferRawInsert`;
- quarantine `lib/quarantine/list-quarantine.ts#QuarantineListItem`.

Pole ceny, balení, platnosti, značky a image key se opakují, ale nullability a povinná metadata odpovídají různým stavům pipeline. Aktivní jsou všechny kromě jednotlivých testových re-deklarací. Nejvíce uživatelů má root `OfferRow`; nejstriktnější validaci má `LidlPageOffer`; DB allowlist drží `OffersRawInsertRow`. Není bezpečný jeden univerzální vítěz. Cílová architektura má zachovat stage boundaries: `LidlPageOffer` jako validovaný extraction typ a `OffersRawInsertRow` jako jediný write kontrakt. Po rozhodnutí lze odstranit ruční field re-deklarace v `BatchProductCardSource`/testech pomocí odvozených typů, nikoli sloučit runtime entity. Testy musí kompilací a runtime validací pokrýt přechody extraction → review → raw/quarantine → user DTO.

### 8.2 Typ uvnitř UI komponenty je importován knihovnou — C

`ReviewOfferRow` je deklarován v `components/review/offers-table.tsx`, ale importují jej `lib/review/product-card-view-model.ts`, `lib/product/map-batch-item-to-product-card-vm.ts` a další non-UI moduly. Současně `local-quarantine.tsx` používá vlastní `type ReviewOfferRow = any`. Jde o typovou duplicitu i obrácenou závislost. Aktivním vítězem tvaru je striktní `ReviewOfferRow` (ne `any`), ale umístění vyžaduje architektonické rozhodnutí; proto C. Po sjednocení lze odstranit `any` alias a ruční rozšíření. Nutný typecheck všech parser routes a test lokální karantény s neúplným legacy storage payloadem.

## 9. Konfigurační duplicity

### 9.1 Supabase klienti — D s jedním B podproblémem

Root má:

- `@/lib/supabaseClient#getSupabase`: anon/publishable singleton pro veřejná data a API;
- `@/lib/supabase/browser#createBrowserSupabaseClient`: cookie-session browser klient, 8+ produkčních volání v auth/list/watchlist/beans;
- `@/lib/supabase/server#createServerSupabaseClient`: Server Components/admin session;
- `@/lib/supabase/middleware#updateSession`: request/response cookie refresh;
- inline `createServerClient` v `app/auth/callback/route.ts`: OAuth exchange na redirect response;
- service-role varianty popsané v §5.4.

První čtyři nejsou zaměnitelné: liší se runtime, cookies, RLS/session a lifecycle. **D — neslučovat klienty**. Společná env logika už existuje v `@/lib/supabaseEnv`; middleware ji ale obchází a čte jen `NEXT_PUBLIC_SUPABASE_URL`, zatímco ostatní dovolí i `SUPABASE_URL`. To je samostatný B překryv konfigurace. Testy jsou hlavně přes mocky `AuthProvider`/shopping hooků; chybí contract test env precedence a cookie zápisu.

Parserový `lib/supabase/client.ts` vytváří anon klient při importu s non-null assertion, zatímco `lib/supabase/admin.ts` vrací cachovaný service klient nebo null. Jde o jinou Next aplikaci, proto se root a parser klienti nesmí sloučit. Parser browser klient navíc neakceptuje publishable default key; případné sjednocení env názvů vyžaduje samostatný konfigurační test.

### 9.2 Dvě env šablony — B

`.env.example` a `env.example` dokumentují stejný setup, ale žádná není nadmnožinou. README používá `env.example`. Novější je `env.example` (2026-03-30 vs 03-24) a obsahuje `NEXT_PUBLIC_SITE_URL`, `IMPORT_SECRET`, `SUPABASE_SERVICE_ROLE_KEY`; starší jako jediná obsahuje `NEXT_PUBLIC_OFFERS_PIPELINE_MODE`. Vítězem je `env.example` po doplnění pipeline režimu a po kontrole všech `process.env` čtení. Potom lze druhou šablonu nahradit odkazem/odstranit. Test: statický seznam povinných a bezpečně dokumentovatelných env proměnných; žádné reálné secret hodnoty.

### 9.3 Redirect na nákupní seznam — B

`next.config.ts` definuje `/nabidkova-karta → /mapa` jako permanentní redirect. `src/app/nabidkova-karta/page.tsx` definuje `/nabidkova-karta → /muj-nakupni-seznam` přes dočasný `redirect`; `/mapa` pak permanentně vede na stejný kanonický cíl. Config je starší (2026-03-30), route novější (2026-07-15) a současné architektuře odpovídá přímá route na `/muj-nakupni-seznam`. `shoppingListRoutes.test.ts` testuje jen `/mapa`, ne konflikt. Vítěz je jedna přímá autorita na kanonickou route; po sjednocení lze odstranit druhou definici a dvojitý hop. Před změnou testovat status kód, Location, query preservation a canonical metadata.

### 9.4 Dvě Next/Tailwind aplikace — D

Root a `parser/leaflet-review-app` mají vlastní `package.json`, `next.config.ts`, PostCSS, globální layout a Supabase klienty. To není kandidát na sloučení: root používá Next 16.1/Tailwind 3, parser Next 16.2/Tailwind 4, jiné porty, server packages i runtime. **D — záměrná konfigurační duplicita**. Sdílené root importy parseru (`../../../../src/lib/...`) jsou konkrétní povolená vazba pro importní kontrakt, ne důvod sloučit build konfigurace.

## 10. Historické duplicity

### 10.1 Starý parser batch status — A

`parser/.../lib/ui/batch-status.ts#batchStatusLabel` nemá volajícího a závisí na historickém `lib/db/types.ts`. Aktivní `components/batches/batches-client.tsx` používá novější `@/lib/status/status-model#batchImportStatusLabelCs`, který rozlišuje raw/quarantine stavy a má širší status model. Novější je `status-model.ts` (2026-04-11 vs 03-26), má více konzumentů, starý helper nemá test. Vítězem je `status-model.ts`; odstranit lze starý helper a po import scan i osiřelé typy. Testovat všech šest `BatchStatus` hodnot a unknown fallback.

### 10.2 Starší root price/UI helpery — D

`src/lib/savingsFromProductCard.ts`, `src/lib/offerPriceBreakdown.ts`, `src/components/prehled/ProductCard.tsx` a `src/components/shopping/ProductShoppingBar.tsx` představují starší ProductCard-first cestu. Aktivní feed mapuje `OfferRow` přes `mapOfferRowToProductCard`, cenu řeší `resolveOfferPrice` a shopping akce používají `OfferShoppingActions`. Staré moduly jsou bez produkčních importů nebo pouze test-only. Jejich chování není stejné: stará úspora důvěřuje `hasSale` a prostému rozdílu, nový resolver kontroluje validitu/blokace. Vítězem je nový offer-first tok. Odstranění patří až do samostatného dead-code úkolu po testech aktivních karet; tento audit nic nemaže.

### 10.3 Prompt singular/plural je historický API rozštěp — C

Obě routy používají stejný store a `upsertPrompt`, ale singular vrací item s defaultem pro Lidl a plural list. Zkopírovaný POST vrací jednou `{ok, ...record}` a podruhé `{ok, prompt: record}`. UI používá obě, takže nejde jednu označit za mrtvou. Kolekční `/api/parser-prompts` je doporučený budoucí vítěz, singular musí zůstat compatibility adapter, dokud nebudou změněni všichni klienti a E2E contract. Přímý persistence E2E pokrývá singular save/reload, nikoli plural create response.

## 11. Doporučené pořadí sjednocování

1. Obnovit zelenou baseline testem kontraktu `savings_desc` vůči `resolveOfferPrice`; bez produkční změny vyjasnit validitu fixture.
2. Přidat characterization testy aktivních offer cards a jejich formátování ceny; bez nich se nedotýkat komponent.
3. Sjednotit čisté `round2` volání na existující export — A.
4. Odstranit přesnou nepoužívanou parser history kopii a starý batch status helper — A, v samostatných změnách.
5. Sjednotit admin duplicate-report CSS/shell, zachovat obě datové routy — A/B.
6. Sjednotit `daysUntilValidFrom` a parser datum+čas po zamrazení timezone testů — B.
7. Vyřešit redirect `/nabidkova-karta` a env šablony — B.
8. Sjednotit root service-role konfiguraci a přidat security contract testy — B.
9. Rozhodnout jeden search význam a přidat suggestion→results parity — C.
10. Zvolit `resolveOfferPrice` jako jediný price resolver a migrovat recommendation — C.
11. Teprve potom sjednotit compact offer-card render mezi `HledaniOfferCards` a `HledaniResultsDeck` — B.
12. Odstranit raw-if-filtered-all fallback po integračních testech a provozním rozhodnutí o prázdném feedu — C, nejvyšší runtime riziko.
13. Parser API routy/formuláře řešit odděleně: OCR B, prompt API C, importní adaptéry a rozdílné runtime klienty ponechat D.

## 12. Požadované testy před změnami

Minimální testovací sada napříč nálezy:

1. **Offer-card DOM/interaction parity:** všechny statusy, ceny, images, detail href, select/add/watch, ad inserty, filtry a empty state.
2. **Currency contract:** 0/whole/fraction/rounding/invalid a locale `cs-CZ`; rozlišit detailní a whole-Kč režim.
3. **Price resolver matrix:** všechna cenová pole, loyalty flag, corrected price, anomaly/public block, active/future/expired/unknown a recommendation output.
4. **Feed fallback integration:** view empty/error, raw non-empty, strict/legacy, pipeline filters all/some, dedupe a CSV export.
5. **Search parity:** stejné normalizované query pro suggestions a výsledky, brand-only rozhodnutí, escapes, diakritika a click-through.
6. **Date/time:** fake clock, Europe/Prague, UTC boundary, invalid ISO a DST.
7. **Supabase client contract:** env precedence, missing keys, anon vs authenticated vs service-role, cookie get/set a žádný service secret v client bundle.
8. **Admin report render:** oba row shapes, `import_count`, error/empty, admin guard a shodný shell.
9. **Redirect contract:** status + Location pro `/nakupni-seznam`, `/mapa`, `/nabidkova-karta`; nejvýše jeden hop na canonical.
10. **Parser OCR route parity:** file/intake, size/MIME/page/source, OCR failure a kompatibilní JSON.
11. **Prompt API contract:** singular GET default, plural GET, oba POST response shapes během migrace, persistence error codes.
12. **Import parity:** raw row, quarantine reason map, transaction/partial failure, derived/image fields a typové přechody.

## 13. Jediný doporučený první úkol

### Obnovit zelený kontrakt řazení `savings_desc` vůči novému `resolveOfferPrice`

Přesný rozsah prvního úkolu je pouze testovací:

- v `src/lib/sortOffersForFeed.test.ts` dát třem fixture explicitní aktivní `valid_from`/`valid_to` a předpokládané cenové role;
- samostatně otestovat, že nabídka s neznámou platností má podle `resolveOfferPrice` nulovou veřejnou úsporu a jak se řadí při shodě;
- ověřit deterministický tie-break nebo výslovně zakotvit stabilní vstupní pořadí;
- spustit celý `npm test` a požadovat 239/239 zelených testů;
- neměnit produkční řazení, resolver ani veřejné UI v tomto prvním úkolu.

Proč první právě toto: testovací baseline je již červená přesně na hranici dvou překrývajících se odpovědností — řazení podle úspory a nového cenového resolveru. Dokud není jasné, zda je chyba ve fixture, v očekávání nebo v produkční politice neznámé platnosti, každý další cleanup může tuto regresi zamaskovat. Po obnovení zelené baseline má následovat characterization test `HledaniOfferCards` vs `HledaniResultsDeck`; doporučeným UI cílem zůstává `HledaniResultsDeck`.
