# Šetřík – audit současného stavu

Datum auditu: 2026-07-19  
Rozsah: lokální obsah `F:\kopie\setrik`; bez připojení a zápisu do živé databáze.  
Potvrzený zdroj pravdy dodaný zadavatelem: `imports.id = uuid`, `offers_raw.id = bigint`, `offers_raw.import_id = uuid`, `offers_quarantine.id = bigint`, `offers_quarantine.import_id = uuid`.

## 1. Executive summary

Projekt je zachranitelný bez kompletního přepisu. Hlavní aplikace má funkční App Router, serverové i klientské načítání, autentizační session přes `@supabase/ssr`, serverově ověřovaný admin, uživatelský feed, vyhledávání, seznam, sledování, odměny a rozsáhlé doménové testy. Parser/admin má reálný intake, OCR/vision, review, karanténu a transakční commit. Nejde tedy o prázdný prototyp. Důkaz: `src/app`, `src/domain/offers`, `src/hooks`, `parser/leaflet-review-app/app`, `parser/leaflet-review-app/lib`; hlavní testy provedly 221 testů, z nichž 220 prošlo; parserový `npm run verify` prošel 9/9 dílčích kontrol.

Největší problém není UI, ale neexistence reprodukovatelného databázového kontraktu. Kořenový `sql/001_imports_and_quarantine.sql` očekává BIGINT pro `imports.id`; parserová migrace `20250324120000_leaflet_admin.sql` očekává UUID pro `offers_raw.id` a `offers_quarantine.id` a karanténě vůbec nedává `import_id`. Obojí je v rozporu s potvrzenou živou hybridní DB. `sql/025_offer_price_snapshots.sql` správně očekává BIGINT pro `offers_raw_id`, ale chybně BIGINT pro `import_id`, takže jej nelze bezpečně spustit nad živým schématem.

Druhý kritický problém je bezpečnost samostatné parserové aplikace. Její stránky ani zapisovací API nemají auth middleware/guard a endpointy jako `/api/commit`, `/api/intake`, `/api/quarantine/action`, `/api/batches/item` a `/api/generation-request` používají přímé PG nebo service-role klienta. Je-li aplikace veřejně dostupná, kdokoli dosažitelný k endpointu může zapisovat, přesouvat či měnit data. Důkaz: uvedené route handlery a `parser/leaflet-review-app/lib/supabase/admin.ts`; v parseru nebyla nalezena autentizační kontrola.

Třetí blokátor je dvojí, částečně překrývající se importní tok. Hlavní `/api/import` vytváří import a vkládá položky po jedné bez transakce. Parserový `/api/intake` již vytvoří řádek `imports`, ale `/api/commit` vytvoří další řádek `imports`; vazba intake → commit není databázově vynucena. Commit je transakční jen při dostupném přímém PG; vývojový Supabase fallback může zanechat hlavičku či raw řádky bez dokončené karantény. Žádný z těchto toků nepřijímá idempotency key ani nekontroluje opakování celé dávky.

Datový model je použitelný pro stabilizaci nabídek, ale zatím nemá centrální produktovou entitu ani stabilní produktové ID nezávislé na nabídce. `product_family_key`, `comparable_group_key`, normalizovaný název a `user_watchlist.product_key` jsou odvozené textové identity, nikoli referenčně integritní produkt. Historie cen je navržena kolem jednotlivé nabídky a odvozené srovnávací skupiny. EAN nebyl v hlavní nabídce ani v živě používaném SQL kontraktu nalezen.

Nyní není bezpečné přidávat nové funkce závislé na produktech, importech, cenové historii nebo parserovém adminu. Nejdřív je nutné sepsat a testem uzamknout hybridní ID kontrakt bez migrace DB; následně opravit konfliktní SQL a zabezpečit parserové endpointy. Nyní se rozhodně nemají spouštět staré SQL soubory, sjednocovat klienti naslepo, zavádět Master Product, nasazovat parser veřejně ani rozšiřovat SEO o masové dynamické landing pages.

Nejbližší správný krok: přidat malý statický kontraktní test a aplikační typy pro pět potvrzených ID polí (`imports.id` jako UUID string; nabídky jako desetinný string reprezentující BIGINT), bez zásahu do DB a parseru. Tím vznikne automatická brzda proti návratu nekompatibilních typů.

## 2. Rozsah a metodika

- Read-only průchod aplikačními, parserovými, SQL, konfiguračními, testovacími a dokumentačními soubory; hodnoty tajných env proměnných nebyly čteny ani zveřejněny.
- Bezpečně spuštěno: root `npm run lint`, `npm run test`, `npm run build`; parser `npm run lint`, `npm run verify`, `npm run build`.
- Nespouštěno: `import:sample`, `backfill:offers-raw`, `e2e:orion`, E2E testy vyžadující server či možné externí zápisy, žádné SQL.
- Stav živých tabulek mimo pět zadaných typů nelze ověřit z repozitáře. Označení „funkční“ znamená doloženou implementaci a/nebo úspěšný izolovaný test, nikoli produkční smoke test.
- Git metadata jsou neúplná: `.git` je prázdný adresář a Git hlásí „not a git repository“. Větev, historie i přesný původ lokálních změn proto nejsou ověřitelné.

## 3. Stav repozitáře

| Soubor nebo oblast | Zjištění | Riziko | Doporučení |
|---|---|---|---|
| Git | `.git` existuje jako prázdný adresář; `git status`, větev a posledních 20 commitů nelze získat | Bez historie, diffu a rollback základny | Obnovit kompletní `.git` nebo pracovat z řádného clone ještě před implementací |
| Pracovní strom | Nelze určit sledované lokální změny; před auditem existovaly `.next`, `node_modules`, `tsconfig.tsbuildinfo` | Nelze spolehlivě odlišit uživatelské změny | Po obnově Git provést čistou inventuru |
| Hlavní struktura | `src/`, `sql/`, `scripts/`, `docs/`, `public/`, samostatný `parser/leaflet-review-app/` | Dvě aplikace sdílejí některý kód relativními importy | Dokumentovat hranici balíčků |
| Framework | Dvě Next.js App Router aplikace | Rozdílné verze a build chování | Stabilizovat odděleně |
| Hlavní verze | Next 16.1.6, React/DOM 19.2.3, TypeScript `^5` (lock/test hlásí TS 5.9.3) | Plovoucí TS rozsah | Po stabilizaci pinovat v samostatném úkolu |
| Parser verze | Next 16.2.1, React/DOM 19.2.4, TypeScript `^5` | Drift proti hlavní aplikaci | Neaktualizovat během oprav ID/security |
| DB knihovny | Root `@supabase/ssr` 0.6.1, `@supabase/supabase-js` 2.99.2; parser Supabase 2.49.1 + `pg` 8.16.3 | Dva protokoly zápisu a různé verze klienta | Vymezit role, nesjednocovat před kontraktem |
| Validace | Nebyl nalezen Zod; vlastní validátory `importClassify`, `parseLidlPageOffersJson`, sanitizer patchů | Ruční schémata se mohou rozcházet | Doplnit kontraktní testy, ne knihovnu v první etapě |
| Testy | Root Vitest; parser Node assertion scripts + Playwright | Parser nemá jednotný test runner; root neobsahuje E2E | Zachovat existující sady a přidat cílené kontrakty |
| Deploy | Root bez `vercel.json`; parser má `vercel.json`; žádný Wrangler/Cloudflare config | Cloudflare není připraven | Nejprve funkční build, potom cílový runtime |
| Parser/import | Tesseract, PDF.js, OpenAI/Gemini/Ollama, ruční CSV/JSON, OCR heuristiky | Node-only API, externí služby, mock přepínač | Držet parser na Node runtime a server-only |
| `.env.example` | Jen `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Neúplné vůči kódu | V budoucnu doplnit pouze názvy a popisy |
| `env.example` | URL + `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_DEFAULT_KEY` | Dvě konkurenční šablony | Zvolit jednu kanonickou šablonu |
| `.env.local` | Přítomny názvy URL + anon key; hodnoty neauditovány | Chybí doložené serverové secret proměnné | Nevyvozovat produkční konfiguraci |
| Nedokumentované env | Root používá navíc `SUPABASE_URL`, service role, `IMPORT_SECRET`, site URL, pipeline mode; parser dalších 20+ názvů | Nasazení může selhat nebo zapnout fallback/mock | Vytvořit úplný env kontrakt až po security rozhodnutí |

Důkaz: `package.json`, `parser/leaflet-review-app/package.json`, `tsconfig.json`, `vitest.config.ts`, obě env šablony, `next.config.ts`, parserový `vercel.json`.

## 4. Architektura

### Hlavní moduly

| Modul | Účel a vstupní bod | Hlavní soubory / tabulky / klient | Stav | Rizika a závislosti |
|---|---|---|---|---|
| Veřejný frontend | `/`, `/hledani`, detail v query draweru | `HomeFeedView`, `loadHomeOffersFeed`; `offers_visible`, fallback `offers_raw`; legacy `getSupabase` | Funkční s chybami | Anon singleton bez cookies na serveru; fallback může ukázat raw data |
| Nabídka/detail | `/nabidka/[id]` → `/hledani?nabidka=...`; `/nabidky/[slug]` redirect | `fetchOfferById`, `offerSlug`, server SSR klient | Částečně funkční | Detail není samostatná indexovatelná stránka; hledá jen v aktuálním max. 200 feedu |
| Vyhledávání | `/hledani`, `/api/search/suggestions` | `fetchOffersVisible`, `offerSearch`, `searchSuggestions`; `offers_visible` | Funkční s fallbacky | Schéma view není v migracích reprodukovatelné |
| Seznam | `/muj-nakupni-seznam` | `useShoppingList`; `localStorage`, `user_shopping_list`; browser SSR klient | Funkční s fallbackem | Optimistická synchronizace, tiché chyby, nabídka místo stabilního produktu |
| Oblíbené | Hook v produktových kartách | `useWatchlist`; `localStorage`, `user_watchlist.product_key` | Funkční s fallbackem | `product_key` je odvozený text, ne FK |
| Zrnka | `/zrnka` | `useBeans`, `beansRpc`, `user_beans`, `profiles`, referral tabulky | Částečně funkční | UI označuje demo; remote/local stav se liší |
| Auth | `/prihlaseni`, `/auth/callback`, middleware | browser/server/middleware klient; Supabase Auth | Funkční s varováními | Homepage session refresh záměrně vynechán; hook dependency warnings |
| Root admin | `/admin/*`, `/api/health/metrics`, `/api/import/last` | `admin-guard`, `admin_users`, report views; session server klient | Funkční read-only | Závisí na správném RLS a existenci view |
| Root import | `POST /api/import`, CLI sample | `runImportBatch`; `imports`, raw, quarantine; route-local service role | Částečně funkční | Bez transakce a idempotence; alternativní schémata |
| Parser intake/review | Parser `/upload`, `/review`, `/batches`, `/products`, `/quarantine` | local/session storage, service role, `imports`, raw/quarantine, storage | Rozpracovaný, široký | Bez auth; intake a commit vytvářejí oddělené importy |
| OCR/parser | `/api/extract`, `/api/ocr-lidl-page`, `/api/parse-lidl-page`, `/api/normalize` | Tesseract/PDF.js, OpenAI/Gemini/Ollama, vlastní schéma | Částečně funkční | Externí klíče, Node-only, povolitelný mock |
| Parser commit | `POST /api/commit` | `pg` transakce, fallback service role; `imports`, raw, quarantine | Funkční pouze podmíněně | Nechráněný; fallback netransakční |
| Obrázky | Storage `product-types`, review queue, Open Food Facts kandidáti | image keys a generation requests; anon storage klient i admin klient | Rozpracovaný | Více image polí a chybějící jednotná asset entita |
| Historie cen | Čtení `offer_price_snapshots` | `fetchOfferPriceStatsBatch`, SQL 025 | Nelze určit | SQL má chybný typ `import_id`; tabulka nemusí být živě nasazena |
| Analytika | Parser layout Vercel Analytics/Speed Insights; dashboard odvozuje události z tabulek | `@vercel/analytics`, dashboard metrics | Částečná | Žádný vlastní jednotný user event model/consent |
| SEO | Root metadata, dynamické search metadata | layout, `searchSeo`, hardcoded `homeCopy` | Částečné | Chybí robots/sitemap/structured data a produktové landingy |
| SQL | Ručně číslované root skripty + parser timestamp migrace | `sql/*`, parser `supabase/migrations/*` | Konfliktní | Nelze reprodukovat živé schéma |

### Skutečný tok veřejné aplikace

Uživatel → Next.js Server Component `/` nebo `/hledani` → `HomeFeedView` → `loadHomeOffersFeed` → `fetchOffersForUserFeed` → `fetchOffersForHome` → legacy anon `getSupabase()` → `offers_visible` → při prázdnu/chybě schématu `offers_raw` → aplikační validace/deduplikace → při odfiltrování všeho raw UI fallback → mapování karty/obrázku → komponenty.

### Skutečný tok parseru

Soubor/obrázek/CSV → `/api/intake` (temp disk + Storage + nový `imports`) nebo ruční lokální session → OCR/vision/normalize → `/review` v local/session storage → `/api/commit` → **nový** `imports` → `mapOffersForImportRun` → PG transakce → `offers_raw` a `offers_quarantine`; v developmentu volitelně service-role best-effort fallback → veřejná aplikace čte `offers_visible` nebo přímo `offers_raw`.

Karanténa → parser `/quarantine` → nechráněný `/api/quarantine/action` → approve vloží nový raw řádek a následně maže karanténní řádek; nejde o jednu transakci.

## 5. Supabase klienti

| Soubor / funkce | Prostředí, klíč | Cookies/session | Použití | Riziko / duplicita / cílová role |
|---|---|---|---|---|
| `src/lib/supabase/browser.ts` | Browser, anon/publishable | SSR helper spravuje session | Auth, seznam, watchlist, zrnka | Správná cílová browser role; neduplikovat |
| `src/lib/supabase/server.ts` | Server/route, anon/publishable | Čte a zkouší zapisovat cookies | Admin guard, offer detail/related | Správná session role; zápis cookie v Server Component se tiše ignoruje |
| `src/lib/supabase/middleware.ts` | Middleware, anon/publishable | Kopíruje request/response cookies, `getUser()` timeout 1,5 s | Refresh mimo `/` | Správná role, ale fail-open a homepage bez refresh |
| `src/app/auth/callback/route.ts` | Route handler, anon/publishable | Vlastní implementace setAll do redirect response | Code exchange | Oprávněná specializace, ale třetí cookie implementace |
| `src/lib/supabaseClient.ts` | Browser i server, anon/publishable | Bez explicitních cookie adaptérů; singleton | Feed, health, suggestions, historické funkce | Aktivní duplicita; na serveru nepřenáší user session; cílově public data client pouze serverově vymezený |
| `src/app/api/import/route.ts` | Route, service role | `persistSession:false`, `autoRefreshToken:false` | Import | Server-only; správně neveřejný klíč, ale route-local duplicita |
| `src/app/api/import/last/route.ts` | Route, service role při secretu | Bez session | Admin report přes secret | Duplicitní konstrukce; jinak guard používá session klient |
| `scripts/backfill-offers-raw.ts` | Script, service role nebo public fallback | Výchozí auth config | Backfill | Destruktivní script; cílově explicitní server/script klient bez public fallbacku |
| Parser `lib/supabase/admin.ts` | Server/admin, service role | Session vypnuta | Téměř všechna DB admin API a server pages | Klient je serverově importován, ale chybí `server-only` ochrana a auth brána |
| Parser `lib/supabase/client.ts` | Univerzální anon singleton | Výchozí session | Storage public URLs/list (`lib/product-types.ts`) | Duplicitní, env non-null assertion; soubor lze omylem importovat do bundle |
| Parser `lib/db/pg.ts` | Server, DB URL | Neřeší auth session | Transakční commit | Správně Node-only, ale endpoint není autorizován |

Service-role klíč nebyl nalezen v souboru s `use client`; je však použit za veřejně dosažitelnými parser route handlery. Root serverové čtení veřejného feedu session nepotřebuje; admin čtení ji správně přenáší přes `createServerSupabaseClient`. Důkaz: výše uvedené soubory a jejich importy.

## 6. Datové typy

| Soubor / objekt | Entita | Aktuální očekávání | Živý DB typ | Převod a bezpečnost | Riziko / doporučená oprava |
|---|---|---|---|---|---|
| `src/lib/importOffers.ts:21-23,105-133` | `imports.id` | `string`, komentář „bigint nebo uuid“ | UUID | `String(DB id)`, bezpečné pro UUID | Kompatibilní, ale odstranit dvojznačný komentář a validovat UUID |
| `src/lib/importHistory.ts:6-8,74` | `imports.id` | `string` | UUID | `String`, bezpečné; bez UUID validace | Potenciálně rizikové; zavést branded UUID typ |
| `src/app/api/import/last/route.ts` | import ID | string přes helper | UUID | Bezeztrátové | Kompatibilní |
| `src/lib/offerId.ts` | `offers_raw.id` | desetinný string; přijme safe number/bigint z DB | BIGINT | Bezpečné pro string/bigint; odmítne unsafe number | Kompatibilní a nejlepší existující kontrakt |
| `src/lib/offerDisplay.ts:10-12` | offer ID | `string`, komentář připouští UUID | BIGINT | Bez runtime validace typu | Potenciální; typ zúžit na decimal string |
| `fetchOfferById.ts` | offer route ID | decimal string | BIGINT | Regex, `.eq` string | Kompatibilní |
| `fetchOfferPriceStatsBatch.ts` | `offers_raw_id` | string | BIGINT | `String(o.id)`, bezpečné pokud vstup již string | Kompatibilní |
| `buildOffersRawInsertRow.ts:72` | `offers_raw.import_id` | string | UUID | Beze změny | Kompatibilní, chybí UUID validace |
| Parser `import-run.ts` a `map-offers.ts` | `imports.id`, raw/quarantine `import_id` | string | UUID | PG driver vrací UUID string; předává se beze změny | Kompatibilní |
| Parser `list-quarantine.ts` | quarantine id/import ID | oba string | BIGINT / UUID | PostgREST hodnoty normalizuje na string | Kompatibilní, pokud BIGINT nepřijde jako unsafe JS number |
| Parser quarantine action | quarantine IDs | `ids: string[]`, pouze `map(String).filter(Boolean)` | BIGINT | Nevaliduje decimal; bezeztrátové pro string | Potenciální; použít decimal validator |
| Parser item/generation routes | `batch_item_id`, `import_id` | string | BIGINT / UUID | `String`; `batch_item_id` v DB request tabulce je text | Kompatibilní reprezentace, chybí oddělená validace |
| `sql/001...` | import + FK | BIGINT/BIGINT | UUID/UUID | Žádný | Prokazatelně nekompatibilní |
| Parser base migration | offer IDs, quarantine vazba | UUID; karanténa bez `import_id` | BIGINT; má UUID FK | Žádný | Prokazatelně nekompatibilní |
| `sql/025...` | snapshot `offers_raw_id`, `import_id` | BIGINT, BIGINT | BIGINT, UUID | Žádný | Napůl kompatibilní; `import_id` kriticky špatně |
| Test fixtures parseru (`imp-1`, `imp-q`, `imp-b`) | import UUID | libovolný string | UUID | Žádná validace | Testy neověřují živý kontrakt |
| `src/lib/searchSuggestions.test.ts` | offer ID fixture | vstup number | BIGINT | produkce vrací string přes mapper | Potenciální precedens; fixture změnit na decimal string |

Nalezené skupiny:

- Kompatibilní se živou DB: `offerId.ts`, `fetchOfferById`, price stats query, root i parser import runtime přenášející import ID jako string.
- Potenciálně rizikové: obecné `id: string`, nevalidované query/body IDs, testovací ne-UUID import IDs, PostgREST casty `as`.
- Prokazatelně nekompatibilní: root SQL 001, parserová base migrace, snapshot SQL `import_id bigint`.
- Nelze ověřit: skutečné typy `offers_visible.id`, `offer_price_snapshots` v živé DB a generované PostgREST JSON chování bez schema introspekce.

V auditu nebyl nalezen `parseInt` nad import UUID ani `BigInt()` převod v produkční cestě. Přímé `Number()` se týká převážně cen, počtů a `batch_no`, ne pěti kritických ID.

## 7. Databáze a SQL

| SQL soubor/skupina | Účel / tabulky | Očekávané ID typy | Soulad / bezpečnost / stav | Doporučení |
|---|---|---|---|---|
| `sql/001_imports_and_quarantine.sql` | vytvoření imports, FK raw, quarantine | imports BIGINT; offer/quarantine BIGINT | Nesoulad; **nespouštět**; konfliktní/historický | Označit historický a nahradit až ověřenou baseline migrací |
| `002`–`024` | aditivní sloupce, views, indexy, RLS, checks | většinou typy ID nedefinují | Některé mohou sedět, ale bez baseline nelze bezpečnost garantovat; neznámé | Každý rebasovat nad živý schema dump |
| `sql/009`, `010` | duplicate views | seskupení importů/nabídek | Pravděpodobně logicky aktivní | Ověřit view definice proti živým sloupcům |
| `sql/019*` | backfill instrukce/report | bez nové identity | Script může UPDATE celou raw tabulku | Nespouštět bez snapshotu a dry-run reportu |
| `sql/022` a `033` | admin RLS | auth UUID | `033` nahrazuje/překrývá `022`; drop/create policy | Pravděpodobně aktivní, ale vyžaduje kontrolu živých policies |
| `sql/025_offer_price_snapshots.sql` | tabulka, trigger, public RLS, backfill | raw BIGINT správně; import BIGINT špatně | Konfliktní a obsahuje okamžitý backfill INSERT; **nespouštět** | Rozdělit schema/trigger/backfill a změnit FK na UUID až po introspekci |
| `026`, `027`, `030`, `031`, `034` | watchlist, shopping list, beans, referral | vlastní BIGINT + auth UUID | Pravděpodobně kompatibilní, není ověřeno živě | Zachovat pořadí, doplnit migration status |
| `035_user_shopping_list_consolidated.sql` | kompletní alternativní vytvoření seznamu | ID BIGINT | Konfliktní s 027+034; `CREATE TABLE` bez IF NOT EXISTS | Nespouštět nad existující tabulkou; historický/consolidated install script |
| Parser `20250324120000...` | celý starý admin schema | raw/quarantine UUID, jiný imports kontrakt | Zásadně konfliktní; **nespouštět** | Archivovat po vytvoření živé baseline |
| Parser generation-request migrace 2026 | image request workflow | `import_id uuid`, offer ID v textu | Typově odpovídá hybridu, ale závisí na funkci `set_updated_at` ze staré migrace | Učinit samostatně reprodukovatelné |
| Parser prompt migrace | prompt persistence | vlastní UUID | Typově nesouvisející; pravděpodobně aktivní | Ověřit RLS/service-only záměr |

Jednoznačná migrační historie neexistuje. Kořenové soubory jsou ruční inkrementální skripty, parser má separátní timestamp migrace a obě řady zakládají stejné tabulky jinak. Živé schéma nelze z repozitáře reprodukovat. Důkaz: oba migrační stromy a README instrukce „spouštěj podle potřeby“.

## 8. Produkty a nabídky

1. Centrální tabulka produktu: nenalezena.
2. Stabilní produktové ID nezávislé na nabídce: nenalezeno. Existují odvozené `product_family_key`, `comparable_group_key`, canonical name a watchlist `product_key`.
3. EAN: v hlavních offer typech, importním schématu ani root SQL nebyl nalezen; nelze jej navázat ani na produkt, ani nabídku.
4. Nabídku nelze referenčně přiřadit ke stabilnímu produktu; lze ji pouze heuristicky seskupit.
5. Varianty jsou implicitní kombinací názvu, brandu, pack/unit/multipack a odvozených klíčů.
6. Obrázky jsou URL nebo množství klíčů (`approved_image_key`, `suggested_image_key`, `image_key`, candidate fields) v offer řádku a bucketu `product-types`; samostatný asset model není doložen.
7. Historie cen je zamýšlena v `offer_price_snapshots`, agregovaná `(store_id, comparable_group_key)` nebo `offers_raw_id`; nasazení nelze ověřit.
8. `price_total` je hlavní letáková cena; `price_standard` původní/běžná; `price_after_sale` samostatná akční; resolver vybírá a vysvětluje hodnoty.
9. Věrnostní cena: `price_with_loyalty_card` + `has_loyalty_card_price`; párové flyer/loyalty řádky se mergeují.
10. Duplicity: DB report views + aplikační dedupe nad store, canonical identity, cenou a platností; nejsou vynuceny unikátním produktem.
11. Normalizace: `normalizeExtractedName`, canonical fields, subcategory/brand/promo/multipack a odvozené keys.
12. Publikace: import do `offers_raw` → očekávané `offers_visible` → aplikační pipeline; při prázdném view se čte raw.
13. Schválení/karanténa existuje v parser UI a `offers_quarantine`; approve je insert-then-delete bez transakce.
14. Nejslabší místo: chybějící stabilní produktová identita společně s nereprodukovatelným DB kontraktem. To komplikuje historii, watchlist, duplicity i obrázky.

Důkaz: `src/lib/offerDisplay.ts`, `buildOffersRawInsertRow.ts`, `computeOffersRawDerivedFields.ts`, `domain/offers/*`, `mapOfferToProductCard.ts`, parser image workflow a SQL 009/010/025.

## 9. Importní pipeline a parser

| Fáze | Vstup → výstup / tabulky | Hlavní funkce a validace | Chování při chybě / idempotence / riziko |
|---|---|---|---|
| Intake | multipart soubor → temp disk, bucket, nový `imports` | parser `/api/intake`, MIME + 60 MB | Vrací 200 i `partial/local_only`; upload má `upsert:true`; nový UUID intake, ale import není idempotentní |
| Extrakce | intake/file/image → OCR blocks/offers | extract, Tesseract heuristic, vision provider | Externí chyby; mock lze zapnout env; žádný centrální retry queue |
| Normalizace | OCR blocks → strict Lidl offers | Ollama + `parseLidlPageOffersJson` | 502/422; limit 80 bloků; bez persistovaného jobu |
| Review | offers → status/editovaná lokální session | `/review`, local/session storage | Stav může být pouze v browseru; audit log lokální a mazatelný |
| Commit | offers/status → nový import + raw/quarantine | `/api/commit`, custom validator, `mapOffersForImportRun` | PG: BEGIN/COMMIT/ROLLBACK all-or-nothing; dev fallback best-effort; žádná idempotence ani auth |
| Root import | JSON produkty → import + raw/quarantine | `/api/import`, shared classify/derived fields | Secret + service role; po řádcích, první chyba zanechá partial data; žádná idempotence |
| Karanténa | IDs/action → raw nebo změna reason | `/api/quarantine/action` | Approve insert a delete nejsou transakční; opakování může duplikovat raw |
| Publikace | raw → view/feed | `offers_visible`, user-facing pipeline | View SQL není v repu; raw fallback obchází zamýšlenou DB publikační vrstvu |

UUID importu generuje DB default při insertu do `imports`; intake navíc generuje separátní `intake_id` pomocí `randomUUID()`. Parser si intake import ID nepředává do commit create funkce. Retry mechanismus je lokální fallback/provider fallback, nikoli perzistentní job retry. Ucelený audit log neexistuje; pouze `imports.note`, timestamps/statusy generation requests a browser `leaflet_commit_log`.

## 10. Autentizace a admin

Registrace a přihlášení jsou email/password přes `signUp`/`signInWithPassword`; callback podporuje code exchange. Odhlášení volá browser `signOut`. Middleware obnovuje session mimo homepage; server admin používá `auth.getUser()` a členství v `admin_users`.

| Cesta/endpoint | Požadované oprávnění | Skutečná kontrola / klient | Riziko / doporučení |
|---|---|---|---|
| Root `/admin/*` | Admin | `requireAdminPage`, session cookie + `admin_users` | Serverově chráněno; zachovat |
| Root `/api/health/metrics` | Admin | `requireAdminApi` | Serverově chráněno |
| Root `/api/import/last` | Admin nebo import secret | Guard nebo service-role klient | Přijatelné, rotovat/časově porovnávat secret v budoucnu |
| Root `POST /api/import` | Import secret | Header equality; pak service role | Chráněno, ale bez rate limit/idempotence |
| Root public health/export/suggestions | Veřejné | anon public client | Záměrně veřejné; omezit detail chyb a náklady |
| Parser všechny stránky | Admin | Žádná kontrola | Kritické; přidat jednotnou serverovou bránu |
| Parser `/api/commit`, `/api/intake` | Admin/import operator | Žádná; PG/service role | Kritické write exposure |
| Parser `/api/quarantine/action`, `/api/batches/item`, `/api/generation-request`, prompt POST | Admin | Žádná; service role | Kritické edit/delete exposure |
| Parser read diagnostika/stats | Admin | Žádná; service role | Únik interních metrik/schématu |
| Parser intake-file | Admin/session owner | Pouze znalost UUID prefixu | Neautorizované čtení temp uploadu |

RLS není náhradou parser auth, protože service role ji obchází. Důkaz: root `admin-guard.ts`, auth soubory a parser route handlery.

## 11. Frontend

| Stránka | Route / data | Funkční a nefunkční akce / stavy | Dokončení / riziko |
|---|---|---|---|
| Homepage | `/`; skutečná DB, prázdno bez env | Loading fallback, DB banner, feed/cart; marketing/Premium copy hardcoded | 70 %: fungující feed shell, ale raw fallback a prototyp CTA |
| Hledání | `/hledani`; DB + suggestions API | Search/filter/detail drawer/list/watch; error může být potlačen při promise catch | 75 %: nejucelenější uživatelský tok; jeden failing sort test |
| Detail legacy | `/nabidka/[id]` | Fetch DB a redirect | 60 %: kompatibilní ID, ale žádná vlastní stránka |
| Detail slug | `/nabidky/[slug]` | Pouhý redirect do search draweru | 30 %: SEO/detail URL není samostatný obsah |
| Nákupní seznam | `/muj-nakupni-seznam`; DB + localStorage | CRUD množství, scénáře, UI sync | 70 %: backend sync existuje; odkaz `/jak-pocitame-usporu` neexistuje |
| Mapa | `/mapa` | Permanent redirect na seznam | Zastaralá route |
| Možnosti řešení | `/moznosti-reseni`; DB nabídky | Interaktivní klient, Premium CTA → zrnka | Prototyp/přesměrovaná monetizace |
| Přihlášení | `/prihlaseni`; Supabase Auth | signup, signin, callback, signout v nav | 75 %: implementováno, bez auth E2E |
| Zrnka | `/zrnka`; DB RPC nebo local demo | Odměny/leaderboard | 55 %: explicitně demo, dual state |
| Podmínky | `/podminky`; hardcoded | Statická stránka | Funkční, neadministrovatelná |
| Root admin | `/admin/*`; skutečná DB | Pouze přehledy/QA, žádné produktové CRUD | Funkční read-only |
| Parser dashboard/upload/review/batches/products/quarantine | samostatná app; DB + localStorage | Reálné editace/importy a fallbacky | Funkčně široké, ale bezpečnostně nenasaditelné veřejně |

Mobilní stav je odvozen z responzivních CSS/Tailwind breakpointů a několika komponentových testů; skutečný device/E2E audit nebyl proveden. Mrtvé odkazy: root `/jak-pocitame-usporu`; parser `/local-history` z `/audit` (existuje `/history`). Notifikační zvonek a hlas/chat jsou explicitně neaktivní. Premium/Esterka CTA většinou vedou na `/zrnka`, nikoli platbu či Premium backend.

## 12. Administrace

| Entita/vlastnost | Zobrazit | Vytvořit | Upravit | Odstranit | Ochrana / živá DB / riziko |
|---|---:|---:|---:|---:|---|
| Nabídka raw/quarantine | Ano | Commit/approve | Ano: název, ceny, balení, brand, category, platnost, image stav | Karanténa se maže při approve | Parser nechráněn; DB ano přes service role |
| Stabilní produkt | Ne | Ne | Ne | Ne | Entita neexistuje |
| Obchod/pobočka | Jen `store_id` text | Ne | Částečně před commitem | Ne | Žádný katalog obchodů/poboček |
| Kategorie | Ano | Jako text na offer | Ano na offer | Vyprázdnit | Není centrální taxonomy CRUD |
| Podkategorie | Ve veřejném QA/feedu | Ne | Ne v admin UI | Ne | Odvozená pipeline |
| Obrázek | Ano | Candidate/generation/upload | Klíč + approve/reject | Neprokázáno | Více polí, nechráněné API |
| Cena/běžná/věrnostní | Ano | Při importu | Ano v parser item editoru | Nulovat | Živá DB přes service role |
| Akční cena `price_after_sale` | Ve feed typu | Neprokázáno v parser editoru | Ne | Ne | Rozdíl mezi veřejným typem a admin editorem |
| Datum platnosti | Ano | Ano | Ano | Nulovat | Parser API nechráněno |
| Dostupnost | Ne jako vlastní entita | Ne | Ne | Ne | Pouze platnost/active flags |
| Schválení nabídky | Ano | Ano | Ano přes status/karanténu | Ano částečně | Insert-delete není atomický |
| Pořadí/homepage/hero/recommended | Hardcoded | Ne | Ne | Ne | Změna vyžaduje kód |
| SEO title/description/slug/canonical/noindex/links/redirects | Kód | Ne | Ne | Ne | Žádný CMS/admin SEO |

## 13. SEO

| Oblast | Implementace / zdroj | Stav / riziko / doporučení |
|---|---|---|
| Globální metadata | Root layout, `HOME_SEO`, `NEXT_PUBLIC_SITE_URL` fallback localhost | Částečné; produkce musí mít site URL |
| Dynamické metadata | `/hledani?q=` generuje title, description, canonical, OG | Funkční a testované; nekonečné query URL bez robots strategie |
| Canonical | Hledání a podmínky | Částečné; detail přesměrován do query URL |
| Open Graph | Jen hledání | Částečné; bez image/Twitter |
| Robots/sitemap | Nenalezeny | Neexistuje |
| Structured data/schema.org | Nenalezeno | Neexistuje |
| Produkt/kategorie/obchod landingy | Produkt detail je redirect; centrální entity chybí | Nepřipravené; nevytvářet masově |
| Interní odkazy | Nav, feed/detail/seznam/admin | Existují, ale dva mrtvé odkazy a prototyp CTA |
| Redirecty | Next config + route redirects | Aktivní, některé cyklicky koncepční (`nabidkova-karta` config → `/mapa` → seznam, zatímco page redirectuje přímo) |
| Indexovatelný obsah | SSR homepage/search/podmínky | Ano částečně; hardcoded copy, DB feed dynamický |
| Parser SEO | Jedna globální metadata; admin app | Měl by být noindex a za auth, ale není doloženo |

## 14. Analytika

Transakční data: `user_watchlist`, `user_shopping_list`, `user_beans`, profily/referral; browser localStorage fallbacky. Analytické události uživatelského produktu (view, click, search query, category/store click, position, recommendation, referral source, device) se do vlastního jednotného event modelu neukládají. Parser přidává Vercel Analytics a Speed Insights a dashboard zpětně konstruuje workflow „events“ z imports/raw/quarantine/staging, což jsou provozní agregace, ne event log.

Souhlas/cookie banner a privacy preference nebyly nalezeny. Vercel Analytics je renderována bez repo-level consent brány. Zápisy seznamu/watchlistu jsou transakční uživatelské akce, nikoli analytika; beans RPC je vedlejší gamifikační zápis a může probíhat po watchlist akci. Duplicitní analytika není u vlastního modelu relevantní, protože model neexistuje; odvozené parser KPI však mohou jednu položku interpretovat z více tabulek a mají dedupe/fallback logiku.

## 15. Testy a build

| Příkaz | Výsledek | Chyby / nejdůležitější chyba | Blokující? |
|---|---|---|---|
| Root `npm run lint` | Exit 0 | 0 errors, 4 hook dependency warnings (`useWatchlist`, `useBeans`) | Ne pro build; ano jako signál stale session closure |
| Root `npm run test` | Exit 1 | 1/221 fail; `sortOffersForFeed` očekává `1,2,3`, dostal `3,1,2` | Ano pro test gate a důvěru ve savings sort |
| Root `npm run build` | Timeout 181 s | Zůstal na „Creating an optimized production build“; middleware deprecation warning | Nelze potvrdit build; release blokátor |
| Root typecheck | Nespouštěn | Skript `typecheck` v package.json neexistuje | Pokrytí dává build jen pokud doběhne |
| Parser `npm run lint` | Exit 1 | 154 errors, 42 warnings; převaha `no-explicit-any`, hook rule false-positive/useFileOnly, set-state-in-effect | Ano pro lint gate |
| Parser `npm run verify` | Exit 0 | 9/9 skriptů prošlo; ESM package warnings | Ne; potvrzuje vybrané helpery, ne integraci DB/auth |
| Parser `npm run build` | Exit 1 | Turbopack nedokázal vytvořit Windows junction pro `tesseract.js` | Ano pro tento Windows/build kontext |
| Parser E2E | Nespouštěno | Vyžaduje běžící app a některé scénáře/seed mohou pracovat s externím stavem | Nelze ověřit |

Existují unit/contract testy pro doménu, seznam, auth provider, parser helpery a Playwright specs pro parser. Chybí doložené integrační testy živé DB, RLS/admin authorization, root import atomicity/idempotence a kritický end-to-end user tok.

## 16. Deployment

| Oblast | Vercel stav | Cloudflare stav | Konflikt / riziko / pořadí |
|---|---|---|---|
| Root app | Konvenčně kompatibilní Next, bez explicit config; build neověřen | Bez config | 1. zprovoznit reprodukovatelný build |
| Parser app | `vercel.json`, Node runtime/maxDuration, Analytics | Nekompatibilní bez adapteru; PG, fs, Tesseract/PDF jsou Node-specific | 2. zabezpečit; 3. stabilizovat Vercel; Cloudflare až později |
| Env | Mnoho proměnných mimo šablony | Bez bindings config | Doplnit kanonický seznam názvů |
| Cookies | Root SSR/middleware implementace | Edge kompatibilitu nutno ověřit | Nejdřív sjednotit role, ne kód naslepo |
| Server routes | Root + parser Node handlers | Parser fs/Buffer/pg/os tmp vyžaduje Node | Cloudflare Workers nepřipraven |
| Cron | Nenalezen | Nenalezen | Neexistuje |
| Cache | Parser gallery no-store; root dynamic search; jinak výchozí | Neurčeno | Definovat po stabilizaci dat |
| Images | Public + Supabase Storage; parser `<img>` warnings | Loader/config nenavržen | Stabilizovat asset kontrakt |

## 17. Duplicity a technický dluh

| Soubor/oblast | Typ problému a důkaz | Používá se / riziko odstranění | Doporučení |
|---|---|---|---|
| Supabase klienti | 4 root konstrukce + 2 parser konstrukce + PG | Duplicitní, aktivní; vysoké riziko odstranění | Nechat, nejprve označit role a usage testy |
| `getSupabase` vs SSR clients | Stejná URL/key, rozdílná session | Aktivní | Public read oddělit od user-session klienta v pozdější etapě |
| Importy | Root `runImportBatch` a parser commit mapují do stejných tabulek jinak | Oba aktivní/pravděpodobně aktivní | Zvolit kanonický produkční tok po observaci |
| SQL baseline | Root 001 vs parser 202503 migration | Konfliktní, nebezpečné | Nikdy nespouštět; vytvořit ověřený schema manifest |
| Shopping SQL | 027+034 vs 035 consolidated | Duplicitní install cesty | Označit historické/greenfield použití |
| History component | `app/history/page.tsx` a `components/history/local-history-view.tsx` obsahují téměř shodnou logiku | Aktivnost druhé nelze určit | Porovnat import graph před refaktorem |
| Parser `leaflet-next-scaffold` | V inventuře obsahuje vlastní `node_modules`, bez zdrojové app struktury | Pravděpodobně nepoužívaný artefakt | Nemazat bez Git historie; vyloučit z audit/build scope |
| `_tmp.txt`, screenshots, runtime/vercel logs | Vývojové artefakty | Pravděpodobně nepoužívané, mohou obsahovat provozní data | Prověřit citlivost a až pak archivovat/ignorovat |
| Parser `/audit` | Explicitní placeholder, odkazy na neexistující `lib/audit/...` a `/local-history` | Aktivní route, obsah zastaralý | Označit placeholder/noindex nebo dokončit až po auth |
| Hardcoded product/marketing | `homeCopy.ts`, Premium/Esterka/location copy | Aktivní | Nepřesouvat do adminu před stabilní datovou vrstvou |
| Raw fallback | `fetchOffersVisible`, `fetchOffersUserFeed` | Aktivní produkční fallback | Po potvrzení view odstranit pouze s testy |
| TODO/FIXME | Několik placeholder/mock/fallback komentářů, notifikace neaktivní | Různé | Evidovat po modulech, ne hromadně mazat |

Bez kompletního Git/import graph nelze žádný soubor bezpečně označit za definitivně nepoužívaný.

## 18. Stav modulů

Procenta jsou orientační repo-level připravenost: 100 % by znamenalo implementaci, ochranu, testy a reprodukovatelný build/schema.

| Oblast | Stav / dokončenost | Důvod | Největší blokátor / krok |
|---|---|---|---|
| Základ aplikace | Funkční s chybami – 70 % | Široký App Router + 220 passing testů | Build timeout; stabilizovat gate |
| Autentizace | Funkční s chybami – 70 % | Login/signup/callback/session/admin guard | Chybí E2E, homepage refresh odlišný |
| Admin root | Částečný – 45 % | Bezpečné read-only reporty | Bez CRUD |
| Parser admin | Funkční, ale nebezpečný – 45 % | Široké workflow a testy | Žádná autentizace |
| Produkty | Prototyp – 25 % | Pouze odvozené identity | Chybí stabilní produktová entita |
| Nabídky | Funkční s chybami – 70 % | Import/feed/detail/mapování | Schema/view a raw fallback |
| Obchody | Prototyp – 20 % | Jen `store_id` text/map label | Bez entity/poboček |
| Importy | Částečné – 50 % | Dva reálné write toky | Neidempotentní a konfliktní |
| Parser/OCR | Částečné – 60 % | OCR/vision/manual flow | Externí runtime, build a auth |
| Normalizace | Funkční s chybami – 65 % | Sdílené derived fields + testy | Bez DB contract/integration |
| Historie cen | Prototyp – 30 % | SQL a reader existují | SQL UUID/BIGINT konflikt |
| Vyhledávání | Funkční s chybami – 70 % | Query, suggestions, SEO | View není reprodukovatelné |
| Nákupní seznam | Funkční s chybami – 70 % | Local+DB CRUD a testy | Identity nabídky, mrtvý link |
| Oblíbené | Částečné – 60 % | Local+DB sync | Odvozený product_key a hook warning |
| Homepage | Funkční s prototypy – 65 % | DB feed + responzivní komponenty | Hardcoded monetizace |
| Obrázky | Částečné – 50 % | Storage/candidate/review pipeline | Více nejednotných polí |
| SEO | Částečné – 40 % | Metadata/canonical/OG search | Bez sitemap/robots/entities |
| Analytika | Prototyp – 20 % | Vercel telemetry + odvozené ops KPI | Bez event modelu/consentu |
| Zrnka | Prototyp – 50 % | SQL RPC, UI a local fallback | Demo charakter, bez E2E |
| OCR účtenek | Neexistuje – 0 % | Nalezeno jen OCR letáků | Nová funkce až po stabilizaci |
| Optimalizátor | Prototyp – 35 % | Seznamové scénáře a savings výpočty | Nejde o globální optimalizační službu |
| Esterka | Prototyp – 25 % | Hardcoded doporučení/paywall copy | Bez modelu/backendu/personalizace |
| Premium | Prototyp – 15 % | UI a cenový text | Bez subscription/payment/access control |
| Cloudflare | Neexistuje – 0 % | Žádný config/adapter | Nejprve Node build/backend |
| Testy | Funkční s mezerami – 60 % | 220 root pass + parser verify | 1 fail, parser lint, bez DB/security E2E |

## 19. Registr rizik

| ID | Riziko / důkaz | Pravděpodobnost | Dopad | Priorita | Dotčené části / opatření |
|---|---|---|---|---|---|
| R1 | UUID/BIGINT nesoulad v SQL 001, parser base a SQL 025 | Vysoká | Kritický | P0 | DB/import/history; zakázat spuštění, kontraktní test |
| R2 | Staré SQL nad živou DB; neexistuje baseline | Vysoká | Kritický | P0 | Všechny tabulky; read-only schema snapshot a manifest |
| R3 | Parser write API bez auth používá service role/PG | Vysoká | Kritický | P0 | Parser/admin; serverová auth brána před veřejným deployem |
| R4 | Import bez idempotence | Vysoká | Vysoký | P0 | Root/parser; idempotency key + unique constraint po analýze |
| R5 | Root import a quarantine approve mohou zanechat partial data | Střední | Vysoký | P1 | Import; transakční/RPC hranice |
| R6 | Více klientů s rozdílnou session | Střední | Vysoký | P1 | Auth/data; role matrix a testy |
| R7 | Parser service role není označen `server-only` | Střední | Kritický | P1 | Bundle safety; přidat server-only guard |
| R8 | Produkty bez stabilní identity | Vysoká | Vysoký | P1 | History/watchlist/dedupe/images; nejprve měřit, pak modelovat |
| R9 | Historie navázaná na raw offer + chybný import FK SQL | Vysoká | Vysoký | P1 | Price history; neopravovat migrací bez live introspekce |
| R10 | `offers_visible` nereprodukovatelné, raw fallback mění publikační pravidla | Střední | Vysoký | P1 | Veřejný feed/admin parity; zdokumentovat view |
| R11 | Root test savings sort selhává | Vysoká | Střední | P1 | Feed pořadí; vyjasnit očekávání a opravit samostatně |
| R12 | Parser lint 154 errors | Vysoká | Střední | P2 | Maintainability; rozdělit po modulech |
| R13 | Buildy nejsou zelené/ověřené | Vysoká | Vysoký | P1 | Release; reprodukovat v CI, parser junction |
| R14 | Vercel vs Cloudflare Node API | Vysoká | Vysoký | P2 | Parser deploy; Cloudflare odložit |
| R15 | Hardcoded marketing/Premium/SEO a CTA bez backendu | Vysoká | Střední | P2 | Frontend/legal; označit prototypy |
| R16 | Frontend může ukazovat pole, která parser editor neumí (`price_after_sale`, canonical fields) | Střední | Vysoký | P1 | Admin/frontend parity; field matrix test |
| R17 | Parser intake import a commit import jsou rozdílné řádky | Vysoká | Vysoký | P1 | Auditability; explicitní lifecycle ID |
| R18 | Žádný consent pro přítomnou Vercel Analytics | Střední | Střední | P2 | Privacy; právní/technické rozhodnutí |

## 20. Doporučený cílový stav

| Oblast | Proč / co změnit | Co nerozbít / ověření | DB migrace? |
|---|---|---|---|
| Zdroj pravdy DB | Uložit read-only schema manifest/dump a seznam nasazených migrací | Porovnat pět potvrzených typů a všechny views/policies | Ne pro manifest |
| ID typy | UUID branded string pro import; decimal-string pro BIGINT offers | Testy route/API/JSON bez Number coercion | Ne |
| Browser klient | Jediná veřejná anon factory pro client components | Auth/list/watchlist tests | Ne |
| Server session klient | Jediná cookie-aware factory pro user/admin server paths | Callback/middleware/admin E2E | Ne |
| Admin klient | Explicitně `server-only`, service role jen za auth/secret | Bundle scan + unauthorized tests | Ne |
| Produktová identita | Nejprve popsat současné canonical keys a kvalitu matchování; až potom návrh entity | Zachovat nabídky, dedupe a obrázky | Pravděpodobně ano, ale ne nyní |
| Nabídky/historie | Offer BIGINT jako string; snapshot import FK UUID; určit historii produktu vs nabídky | Historické dotazy a trigger test | Ano pro opravu živého schema pouze pokud je potřeba |
| Import pipeline | Jeden lifecycle ID, atomický commit, idempotency key, audit status | Existing parser review a root consumers | Pravděpodobně ano |
| Admin | Parser za session/admin guard; field parity | Root admin auth a parser workflows | Ne nutně |
| Frontend | Odstranit raw fallback až po stabilní view; opravit mrtvé CTA | Feed/list/search tests | Ne |
| SEO | Robots/sitemap, noindex admin/parser, entity pages až po stabilních IDs | Existující search canonical | Ne, případně obsahová data později |
| Analytika | Rozhodnout consent a oddělit user events od transakcí/ops KPI | Nezablokovat akce | Možná |
| Deployment | Zelený Node/Vercel build; teprve potom posoudit Cloudflare adapter | OCR/PG/fs runtime | Ne |

## 21. Implementační roadmapa

Každá etapa je zamýšlena jako jeden commit nebo malá související série.

| Etapa | Cíl a dotčené soubory | Předpoklady / konkrétní úkoly | Kontroly / rizika / rollback | Velikost |
|---|---|---|---|---|
| 1. ID kontrakt | Nový test + minimální typ helpery v `src/lib/offerId.ts` a testech | Potvrzených pět typů; test UUID importů a decimal offer IDs | `npm test`; čistý revert, bez DB | S |
| 2. SQL klasifikace | Dokumentačně označit konfliktní SQL, bez změny živé DB | Schema manifest; header warnings v 001/base/025 | Review diff; rollback textu | S |
| 3. Root import atomicity audit | Přesně popsat failure boundaries a zvolit RPC/PG strategii | ID kontrakt, live capabilities | Unit test partial failures; bez deploye | S |
| 4. Parser lifecycle ID | Spojit intake a commit kontraktem nebo jasně oddělit intake/import | Rozhodnutí lifecycle | Contract tests, duplicate submission test | M |
| 5. Aplikační typy | Nahradit obecné ID stringy branded aliasy po modulech | Etapa 1 | Typecheck/build/tests; revert modulově | M |
| 6. Klient role matrix | Označit server-only admin a public/session usage | Security inventory | Bundle scan, auth tests | S |
| 7. Parser auth gate | Chránit pages a všechny sensitive API | Zvolená doména/session/admin role | 401/403 tests + authorized smoke | M |
| 8. Import idempotence | Idempotency key a atomický commit | Live schema baseline, auth | Repeat-twice integration test | M/L |
| 9. History schema | Opravit snapshot kontrakt a rozhodnout grouping | Stabilní offer/product identity decision | Migration dry-run/staging/rollback SQL | M |
| 10. Admin/frontend parity | Field matrix a shodné publish semantics | Stabilní DB/view | API/UI contract test | M |
| 11. Frontend stabilizace | Savings sort, mrtvé links, error/empty states | Green data tests | Root lint/test/build | S/M |
| 12. Test gate | CI pro obě apps, security/DB contract tests | Build determinismus | Reprodukovat lokálně/CI | M |
| 13. Produkt identity discovery | Měřit collision/coverage stávajících keys; bez okamžitého Master Product | Stabilní imports/history | Read-only report | M |
| 14. SEO základ | robots/sitemap/noindex admin; landingy odložit | Stabilní routes/data | Metadata tests | S |
| 15. Analytics/privacy | Consent rozhodnutí a event taxonomy | Právní požadavky | Non-blocking event tests | M |
| 16. Deploy | Zelený Vercel/Node build; Cloudflare feasibility spike | Vše výše | Staging smoke + rollback deployment | M |

## 22. První doporučený úkol

**Název:** Uzamknout hybridní ID kontrakt statickými typy a testy bez zásahu do DB.

**Proč první:** Největší doložený blokátor je současná existence tří protichůdných schema představ. Malý testovací kontrakt zabrání, aby následující opravy importu, historie a parseru znovu zaměnily UUID a BIGINT.

**Přesný rozsah:**

- Definovat aplikační typ/validátor pro UUID import ID a decimal-string offer ID.
- Doplnit testy pro `imports.id`, `offers_raw.import_id`, `offers_quarantine.import_id` jako UUID string a obě offer IDs jako desetinný string.
- Ověřit odmítnutí `number` pro nabídku mimo safe range, UUID v offer ID a desetinného čísla v import ID.
- Upravit pouze typové komentáře/test fixtures nutné pro zelený kontrakt; žádná migrace ani změna API chování.

**Soubory, kterých se smí dotknout:** `src/lib/offerId.ts`, nový nebo existující `src/lib/offerId.test.ts`, případně jeden nový `src/lib/importId.ts` a jeho test; po výslovném rozšíření ekvivalentní čisté helper testy parseru.

**Soubory, kterých se nesmí dotknout:** `sql/**`, `parser/**` route handlery a migrace, Supabase klienti, auth/middleware, `.env*`, produkční stránky, package manifests/lockfiles.

**Akceptační kritéria:**

- Všech pět potvrzených polí má jednoznačnou reprezentaci.
- Žádný test nepřevádí UUID přes `Number`/`parseInt`.
- BIGINT nabídky se serializuje jako decimal string bez ztráty přesnosti.
- Nové testy procházejí; existující známý failing savings-sort test je evidován odděleně a nezamaskován.
- Žádná DB/external mutation.

**Testovací příkazy:** `npm run lint`; cílený `npm run test -- src/lib/offerId.test.ts` (Vitest předává argument); následně `npm run test` s očekáváním, že známý nesouvisející sort test může stále selhat.

**Rizika:** Příliš široké přetypování může vyvolat velký refaktor; proto první úkol omezuje změnu na helper/contract vrstvu. **Rollback:** revert jediného commitu; bez databázového rollbacku.

## 23. Seznam prozkoumaných souborů

Prohledány byly všechny relevantní textové soubory v těchto oblastech (generované `node_modules`, `.next`, binární obrázky a trénovací data nebyly obsahově auditovány):

- Root konfigurace: `package.json`, lockfile metadata, `next.config.ts`, `tsconfig.json`, `vitest.config.ts`, ESLint, obě env šablony, názvy v `.env.local`, README.
- Celé `src/app`, `src/components`, `src/domain`, `src/hooks`, `src/lib`, včetně všech root testů.
- `scripts/*` se zvláštní kontrolou write skriptů; nebyly spuštěny.
- Všech 35 položek v `sql/` včetně markdown poznámek.
- Dokumentace v `docs/` byla inventarizována a používána jen podpůrně; kód/živý kontrakt měl přednost.
- Parser konfigurace, všechny route/page soubory v `parser/leaflet-review-app/app`, komponenty, `lib`, testovací scripts, E2E specs, docs a všech 6 parser migrací.
- Staticky hledány všechny konstrukce Supabase klienta, tabulkové operace, ID konverze, env reference, metadata, odkazy, mock/fallback/TODO signály a deploy/runtime API.

Zvlášť detailně: `importOffers.ts`, `importHistory.ts`, `fetchOffersVisible.ts`, `fetchOfferById.ts`, `fetchOfferPriceStatsBatch.ts`, `offerId.ts`, root import routes, admin guard, všechny Supabase factories, parser commit/intake/quarantine/batch/generation routes, import-run/map-offers, parser DB klienti, SQL 001/025 a parser base migration.

## 24. Neověřené skutečnosti

- Aktuální větev, posledních 20 commitů a lokální Git diff: chybí platná `.git` metadata.
- Skutečné živé schema mimo pět zadaných ID typů, views, triggers, functions a RLS policies.
- Které SQL soubory byly živě spuštěny a v jakém pořadí.
- Produkční dostupnost, domény, Vercel nastavení, Cloudflare účet/config a tajné env hodnoty.
- Produkční funkčnost `offers_visible`, `offer_price_snapshots`, storage buckets a parser generation-request tabulky.
- Reálná ochrana parseru před upstream proxy/VPN; v samotném repozitáři ochrana není.
- Mobilní vizuální kvalita a kompletní klikací průchod; nebyl spuštěn browser E2E.
- Úspěšný root production build (timeout) a parser build mimo tento Windows junction problém.
- Přesnost OCR/vision nad reálnými letáky, retry provoz a náklady externích providerů.
- Právní požadavky na consent a Vercel Analytics.

Žádná z těchto skutečností nebyla domyšlena; před navazující implementací vyžaduje samostatný důkaz.
