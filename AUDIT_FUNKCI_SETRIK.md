# Audit funkcí aplikace Šetřík

Datum auditu: 21. 7. 2026  
Auditovaná cesta: `F:\kopie\setrik`  
Režim: pouze lokální, bez internetu, bez zápisu do databáze, bez změn aplikace

## 1. Souhrnná čísla

| Metrika | Výsledek |
|---|---:|
| Prověřené funkční požadavky | **141** |
| A — prokazatelně funkční | **46** |
| B — implementované, ale neověřené | **8** |
| C — částečně implementované | **31** |
| D — kostra, mock, demo nebo placeholder | **4** |
| E — zcela chybí | **50** |
| F — rozbité, konfliktní nebo nebezpečné | **1** |
| X — blokované pro ověření | **1** |
| Implementační úplnost | **49,1 %** |
| Prokázaná funkčnost | **32,6 %** |
| Připravenost pro reálné uživatele | **39,9 %** |
| Připravenost administrace | **21,7 %** |
| Přímé testové pokrytí funkčních požadavků | **32,6 % (46/141)** |

### Metoda výpočtu

- Každý řádek matice má právě jeden stav a procento: A=100 %, B=75 %, C=50 %, D=20 %, E=0 %, F=40 % (implementace existuje, ale nesmí být považována za použitelnou), X=50 % (kód existuje, ověření je blokováno). Implementační úplnost je aritmetický průměr těchto 141 hodnot: `(46×100 + 8×75 + 31×50 + 4×20 + 1×40 + 1×50) / 141 = 49,1 %`.
- Prokázaná funkčnost je pouze `A / 141 = 32,6 %`.
- Uživatelská připravenost používá konzervativní váhy A=100 %, B=50 %, C=20 %, ostatní=0 %: `(46×100 + 8×50 + 31×20) / 141 = 39,9 %`.
- Připravenost administrace je stejná váha nad 12 admin požadavky: 1×A, 2×B, 3×C, 6×E = 21,7 %.
- Testové pokrytí není line coverage. Je to podíl požadavků, pro které matice uvádí přímý test nebo právě provedenou cílenou kontrolu: 46/141.

## 2. Manažerské shrnutí

Šetřík není prázdný prototyp. Má skutečnou Next.js aplikaci, veřejný feed nad Supabase, vyhledávání s našeptávačem, centrální cenový resolver, user-facing validační a deduplikační pipeline, jednotný mapper `OfferRow → ProductCardData`, lokální i účtovou verzi nákupního seznamu, autentizaci a malou serverově chráněnou read-only administraci. Root test suite prošla 255/255 testy; typecheck i lint skončily bez chyb.

Produkt však není připraven jako celý cílový spotřebitelský systém. Fotografická čtečka účtenek, spotřeba a zásoby, upozornění, domácnosti, profil a preference, marketingová analytika, experimenty a většina administrace chybí. Cenová historie má SQL a reader, ale reader není napojen na runtime UI. Gamifikace je v aktivní route explicitně lokální demo, zatímco vzdálený hook a RPC existují bokem.

Nejzávažnější aktuální rozpor je produktový: veřejná aplikace používá texty „Esterka doporučuje“, „Kupuj pod…“, „Nejvýhodnější“ a automaticky předvoluje variantu. Navíc `HledaniResultsDeck` označí prostě druhou položku výsledků jako „Sponzorováno“ a třetí jako „Partner nabídka“, aniž existuje obchodní datový příznak. To je reprodukovatelně v rozporu se zákazem doporučování a představuje riziko klamavého označení reklamy.

Reálně použitelným jádrem pro další vývoj jsou nabídky, ceny, validace, deduplikace, vyhledávání, mapper karet, nákupní seznam, auth a ID kontrakty. Bezpečně převzít lze čisté doménové funkce a jejich testy. Nelze bez opravy převzít marketingové pořadí výsledků, Esterku jako doporučovací systém, cenovou historii jako hotovou funkci, demo zrnka ani administraci jako kompletní backoffice.

## 3. Popis auditovaného projektu

- Framework: Next.js 16.1.6 App Router, React 19.2.3, TypeScript, serverové a klientské komponenty.
- Data: Supabase (`offers_visible`, fallback `offers_raw`, auth, `user_shopping_list`, `user_watchlist`, `admin_users`, importní a gamifikační tabulky).
- Hlavní trasy: `/`, `/hledani`, `/muj-nakupni-seznam`, `/moznosti-reseni`, `/zrnka`, `/prihlaseni`, `/podminky`, `/admin/*`.
- API: health, admin metriky, import, historie importů, CSV export a search suggestions.
- Doména: `src/domain/offers/*` — validita, publikace, ceny, deduplikace, normalizace, QA a doporučovací klasifikace.
- Testy: Vitest, 38 testovacích souborů; browser E2E root aplikace nenalezen.
- Importní kontrakt: root umí přijmout JSON dávku přes chráněný `POST /api/import`; externí parser není hodnocen jako chybějící webová funkce.
- Git: `.git` je prázdný; větev, commit a stav pracovního stromu nelze určit. Audit tím nebyl zastaven.
- Inventura: 603 negenerovaných projektových souborů, z toho 206 TypeScript/TSX souborů v `src`.

## 4. Omezení auditu

- Nebyl použit internet, GitHub ani živá databáze; hodnoty `.env.local` nebyly čteny ani zveřejněny.
- Skutečné nasazení tabulek, views, RLS a externí dostupnost proto nejsou potvrzené. Takové řetězce mají nejvýše B/C/X.
- Production build nebyl spuštěn, protože zapisuje do `.next` a zadání dovoluje vytvořit pouze tento report. Build je proto X, nikoli úspěch nebo selhání.
- Nebyl spuštěn dev server ani vizuální browser audit. Responzivita a přístupnost jsou hodnoceny staticky.
- Parser letáků je mimo rozsah; prověřen je pouze root importní kontrakt a zobrazení importovaných dat.
- Existující dokumentace byla podpůrný zdroj. Stav je odvozen přednostně z aktuálního kódu a právě provedených kontrol.

## 5. Kompletní funkční matice

Legenda testu: ✓ = přímý test/aktuální kontrola; — = bez přímého důkazu; X = kontrola blokovaná.

| ID | Oblast | Funkce | Stav / dokončení | Test | Důkaz a skutečný řetězec | Co chybí / admin / převzetí / práce |
|---:|---|---|---|:---:|---|---|
| 1 | Základ | Routování a redirecty | A / 100 % | ✓ | `src/app/**/page.tsx`, `next.config.ts`, `shoppingListRoutes.test.ts` | Převzít; S na úklid historických aliasů |
| 2 | Základ | Homepage | A / 100 % | ✓ | `/` → `HomeFeedView` → `loadHomeOffersFeed`; `homePageRequirements.test.ts` | Reálná DB je externí; blok převzít |
| 3 | Základ | Globální navigace | A / 100 % | — | `layout.tsx`, `AppNav`, `AuthNav`, `SiteFooter` | Admin je viditelný všem, route jej ale chrání; XS UX |
| 4 | Základ | Loading, error a empty stavy | A / 100 % | ✓ | `loading.tsx`, `HomeFeedFallback`, `HomeFeedView` | Základ převzít; rozšířit route-level error boundary S |
| 5 | Základ | Responzivita | B / 75 % | — | CSS modules obsahují mobilní media rules | Bez vizuálního/E2E důkazu; S |
| 6 | Základ | Přístupnost | C / 50 % | — | labely, role, aria v kartách/forms; emoji a custom cards | Bez axe/keyboard auditu; M |
| 7 | Základ | Výkon | C / 50 % | — | server components, lazy images, limity 200/500 | Bez měření, pagination a cache strategie; M |
| 8 | Základ | Logování a monitoring | C / 50 % | — | `console.*`, `/api/health`, `/api/health/metrics` | Bez centralizace, alertů a trace; M |
| 9 | Feed | Hlavní načtení nabídek | B / 75 % | ✓ | `loadHomeOffersFeed` → `fetchOffersForUserFeed` → `fetchOffersForHome` → `offers_visible` | Mockovaný kontrakt ano, živá DB ne; převzít s integračním testem M |
| 10 | Feed | Fallback do `offers_raw` | A / 100 % | ✓ | `fetchOffersRawFallback`; `fetchOffersVisible.test.ts` | Stejná normalizace hledání; správa view chybí |
| 11 | Feed | Aktivní nabídky | A / 100 % | ✓ | `guardUserFacingOffer`, `resolveOfferPrice`; guard/price tests | Převzít |
| 12 | Feed | Budoucí nabídky jsou vyloučeny | A / 100 % | ✓ | `isOfferFutureOnDate`, `guards.test.ts` | Převzít; UI „soon“ je nyní prakticky bez těchto řádků |
| 13 | Feed | Expirované nabídky jsou vyloučeny | A / 100 % | ✓ | `isOfferExpiredOnDate`, pipeline tests | Převzít |
| 14 | Feed | Deduplikace | A / 100 % | ✓ | `dedupeOffers`, `preferLoyaltyRowWhenFlyerPairExists` | Textová identita, ne master product; M do budoucna |
| 15 | Feed | Deterministické řazení | A / 100 % | ✓ | `sortOffersForFeedMode`, ID tie-breaker, test nemutování | Převzít |
| 16 | Feed | Neúplné řádky | A / 100 % | ✓ | `hasValidPrice`, `hasValidPublicIdentity`, guard tests | Obrázek má bezpečný placeholder |
| 17 | Feed | Stránkování / infinite loading | E / 0 % | — | Nenalezeno; pouze pevný limit | Celý modul M |
| 18 | Feed | Filtry | C / 50 % | — | URL chipy karta/timing, DB store/category/brand API | Veřejné UI neovládá celý DB filtr kontrakt; M |
| 19 | Hledání | Whitespace, case a partial match | A / 100 % | ✓ | `sanitizeOfferSearchInput`, PostgREST `ILIKE`, search tests | Převzít |
| 20 | Hledání | Česká diakritika | A / 100 % | ✓ | extracted+normalized sloupce, `offerSearch.test.ts` | Živá kolace neověřena, aplikační kontrakt ano |
| 21 | Hledání | Překlepy | E / 0 % | — | Žádný fuzzy mechanismus | Nový search modul L |
| 22 | Hledání | Skloňování | E / 0 % | — | Nenalezen stemmer/morfologie | L |
| 23 | Hledání | Synonyma | E / 0 % | — | Nenalezena synonymní mapa | M |
| 24 | Hledání | Našeptávač | A / 100 % | ✓ | `SearchAutocompleteInput`, `/api/search/suggestions`, tests | Reálné DB volání neověřeno; kódový řetězec úplný |
| 25 | Hledání | Historie a trendy | E / 0 % | — | Nenalezeno | M/L |
| 26 | Hledání | Kategorie, obchod, značka | C / 50 % | — | API umí některé filtry; suggestions hledají brand | Chybí kompletní veřejné ovládání a entity; M |
| 27 | Hledání | Prázdný dotaz/výsledek a řazení | A / 100 % | ✓ | `loadHomeOffersFeed(...,"hledani")`, `feedSort`, testy | Převzít |
| 28 | Karta | Jednotný mapper | A / 100 % | ✓ | `mapOfferRowToProductCard`, server map fallback | Hlavní runtime karty mapper používají; převzít |
| 29 | Karta | Název a obchodník | A / 100 % | ✓ | `displayNameFromOffer`, `formatStoreDisplayName` | Store je hardcoded mapa, bez entity; M pro plnost |
| 30 | Karta | Obrázky a fallback | A / 100 % | ✓ | `resolveOfferCardImageUrl`, whitelist priorit, 20+ image testů | Ruční approved key má prioritu; automatický infer jej nepřepisuje |
| 31 | Karta | Běžná/akční/loyalty cena | A / 100 % | ✓ | `resolveOfferPrice`, price tests | Převzít centrální resolver |
| 32 | Karta | Jednotková cena | A / 100 % | ✓ | `comparableUnitPriceFromOffer`, tests | Převzít |
| 33 | Karta | Balení, značka, měrná jednotka | C / 50 % | — | pole v `OfferRow`, display helpery; `ProductCardData` balení neobsahuje | Doplnit kontrakt/UI M |
| 34 | Karta | Platnost a čerstvost | A / 100 % | ✓ | validFrom/validUntil, pipeline a price validity | Převzít |
| 35 | Karta | Věrnostní podmínky | A / 100 % | ✓ | `requiresLoyaltyCard`, promo hint/badge | Neřeší konkrétní kartu/program; S/M |
| 36 | Karta | Promo klasifikace a štítky | A / 100 % | ✓ | `promoTypeLabelCs`, mapper tests | Marketingové sponsored štítky jsou samostatně F |
| 37 | Karta | Null/chybějící hodnoty | A / 100 % | ✓ | bezpečné názvy, ceny, obrázek, platnost; render tests | Nevalidní offer vyřadí pipeline |
| 38 | Karta | CTA seznam/watch/detail | A / 100 % | ✓ | `OfferShoppingActions`, `useWatchlist`, detailPath | Watchlist hook nemá přímý test a má lint warning |
| 39 | Karta | Stabilní produktová identita a admin override | C / 50 % | — | offer ID + odvozené canonical keys; approved image override | Chybí produktová entita a admin CRUD; XL |
| 40 | Detail | Detail nabídky | A / 100 % | ✓ | query drawer `HledaniDetailDrawer`, slug lookup, render test | Není samostatná indexovatelná produktová route |
| 41 | Detail | Související nabídky | B / 75 % | — | `fetchRelatedOffersForDetail` existuje | Aktivní caller v detailu nenalezen; zapojit/testovat M |
| 42 | Detail | Vysvětlení ceny | A / 100 % | ✓ | `priceExplainShort`, `priceModel.test.ts` | Převzít, upravit doporučovací copy |
| 43 | Detail | Cenová historie | C / 50 % | — | SQL 025 + `fetchOfferPriceStatsBatch` | Reader nemá runtime caller, živá tabulka neověřena; L |
| 44 | Detail | Graf cen | E / 0 % | — | Nenalezen | M |
| 45 | Detail | Balení a obchodníci v historii | C / 50 % | — | comparable group/store queries v readeru | Bez UI a spolehlivé produktové identity; L |
| 46 | Detail | Zdroj a stáří dat | C / 50 % | — | `dataAsOfYmd`, `sourceTable`, legal copy | Částečně skryté/odvozené, bez úplné provenance; M |
| 47 | Seznam | Přidání a odebrání | A / 100 % | ✓ | `useShoppingList.addEntry/removeEntry`, UI a tests | Převzít |
| 48 | Seznam | Změna množství | A / 100 % | ✓ | increment/decrement/setQuantity, DB tests | Převzít |
| 49 | Seznam | Deduplikace položek | A / 100 % | ✓ | `makeListKey`, merge, hook tests | Klíč je nabídkový/textový; budoucí master product M |
| 50 | Seznam | Lokální uložení | A / 100 % | ✓ | `shoppingListStorage`, tests | Převzít |
| 51 | Seznam | Supabase synchronizace | A / 100 % | ✓ | `user_shopping_list`, queue, rollback tests | Živá RLS neověřena |
| 52 | Seznam | Anonymní/přihlášený uživatel | A / 100 % | ✓ | local → remote merge, AuthProvider | Převzít |
| 53 | Seznam | Označení koupeno | A / 100 % | ✓ | `shoppingListCheckedStorage`, UI Dokončeno | Jen localStorage, ne účetní historie |
| 54 | Seznam | Seskupení kategorie/obchod, čeština | A / 100 % | ✓ | `groupLabel*`, localeCompare `cs`, UI tests | Převzít |
| 55 | Seznam | Sdílení | C / 50 % | — | clipboard „copyRichList“ | Bez sdíleného odkazu, oprávnění nebo domácnosti; M |
| 56 | Seznam | Rodinný seznam a historie | E / 0 % | — | Nenalezen datový model/UI | XL |
| 57 | Seznam | Varianty nákupu | C / 50 % | ✓ | `computeCartScenarios`, `/moznosti-reseni`, tests | Heuristika, auto-volba a doporučovací copy; M |
| 58 | Účet | Registrace, login a logout | A / 100 % | ✓ | Supabase auth v `PrihlaseniClient`, callback, `AuthProvider` | Chybí browser E2E; core převzít |
| 59 | Účet | Reset hesla | E / 0 % | — | Nenalezen | S |
| 60 | Účet | Profil | C / 50 % | — | SQL `profiles`, leaderboard reader | Bez editace profilu; M |
| 61 | Účet | Preference a velikost domácnosti | E / 0 % | — | Nenalezeno | L |
| 62 | Účet | Role administrátora | A / 100 % | — | `requireAdminPage/Api`, `admin_users` | Chybí auth integrační test; převzít s testem |
| 63 | Účet | Sdílená domácnost | E / 0 % | — | Nenalezeno | XL |
| 64 | Účet | Souhlasy | E / 0 % | — | Jen statické podmínky, bez evidence consentu | M |
| 65 | Účet | Export a smazání dat | E / 0 % | — | Nenalezeno | L |
| 66 | Watch | Sledování produktu | A / 100 % | — | `useWatchlist`, localStorage + `user_watchlist` | Chybí přímý test, stabilní product FK; M |
| 67 | Watch | Cenový limit | E / 0 % | — | Nenalezeno | M |
| 68 | Watch | Detekce změny ceny | E / 0 % | — | Nenalezen worker/event | L |
| 69 | Watch | Dostupnost a konec akce | E / 0 % | — | Nenalezen scheduler | L |
| 70 | Watch | E-mail a push | E / 0 % | — | Nenalezen provider/service worker | XL |
| 71 | Watch | Centrum oznámení | E / 0 % | — | Nenalezeno | L |
| 72 | Watch | Limity, tiché hodiny, odhlášení | E / 0 % | — | Nenalezeno | L |
| 73 | Účtenky | Fotografický upload | E / 0 % | — | V root webu nenalezen | XL |
| 74 | Účtenky | Více fotografií, ořez, narovnání | E / 0 % | — | Nenalezeno | XL |
| 75 | Účtenky | OCR účtenek | E / 0 % | — | Nenalezeno; parser letáků se nepočítá | XL |
| 76 | Účtenky | Obchod, datum, číslo účtenky | E / 0 % | — | Nenalezen model/parser | XL |
| 77 | Účtenky | Položky, množství a ceny | E / 0 % | — | Nenalezeno | XL |
| 78 | Účtenky | Slevy, obaly, součet a kontrola | E / 0 % | — | Nenalezeno | XL |
| 79 | Účtenky | Confidence a ruční oprava | E / 0 % | — | Nenalezeno | XL |
| 80 | Účtenky | Deduplikace a párování produktů | E / 0 % | — | Nenalezeno | XL |
| 81 | Účtenky | Historie, soukromí, smazání fotky | E / 0 % | — | Nenalezeno | XL |
| 82 | Účtenky | Admin OCR pravidel | E / 0 % | — | Nenalezeno | XL |
| 83 | Spotřeba | Denní/týdenní/měsíční spotřeba | E / 0 % | — | Nenalezeno | XL |
| 84 | Spotřeba | Vstup z potvrzených účtenek | E / 0 % | — | Účtenky chybí | XL |
| 85 | Spotřeba | Zásoby a ruční stav | E / 0 % | — | Nenalezeno | XL |
| 86 | Spotřeba | Zbývající množství a datum spotřeby | E / 0 % | — | Nenalezeno | XL |
| 87 | Spotřeba | Intervaly a nejistota | E / 0 % | — | Nenalezeno | XL |
| 88 | Spotřeba | Opravy, double count, vratky | E / 0 % | — | Nenalezeno | XL |
| 89 | Spotřeba | Evidence plýtvání | E / 0 % | — | Nenalezeno | L |
| 90 | Spotřeba | Automatické přidání s potvrzením | E / 0 % | — | Nenalezeno | L; nesmí rozhodovat bez uživatele |
| 91 | Gamifikace | Lokální zrnka | D / 20 % | — | `/zrnka` používá `BeansGameClient` + localStorage a sama říká demo | Lze převzít UX/storage helper, ne vydávat jako produkt; M |
| 92 | Gamifikace | Vzdálená zrnka/RPC | C / 50 % | — | `useBeans`, `beansRpc`, SQL 030/031 | Aktivní stránka hook nepoužívá; M |
| 93 | Gamifikace | Streak | C / 50 % | — | local helper + server RPC | Dva nespojené modely; M |
| 94 | Gamifikace | Leaderboard | C / 50 % | — | `Leaderboard` čte `user_beans`/`profiles` | Živá RLS neověřena, privacy/admin chybí; M |
| 95 | Gamifikace | Odznaky, výzvy a cíle | D / 20 % | — | hardcoded TASKS/LOCKED_REWARDS, `soon` | Backend a pravidla chybí; L |
| 96 | Gamifikace | Skutečné odměny | D / 20 % | — | „Premium zdarma (demo)“ bez entitlementu | Payment/entitlement chybí; XL |
| 97 | Gamifikace | Ochrana proti zneužití | C / 50 % | — | denní idempotence v SQL RPC | LocalStorage lze libovolně měnit, bez event ledgeru; L |
| 98 | Gamifikace | Administrace | E / 0 % | — | Nenalezena | L |
| 99 | AI/auto | Importní klasifikace a derived fields | A / 100 % | ✓ | `computeOffersRawDerivedFields`, `buildOffersRawInsertRow`, parity tests | Čistý blok převzít |
| 100 | AI/auto | OCR opravy | E / 0 % | — | V root webu nenalezeno | Parser letáků mimo scope; účtenky XL |
| 101 | AI/auto | Zkratky a produktové párování | C / 50 % | — | canonical normalizace a textové keys | Bez confidence/master produktu/human workflow; L |
| 102 | AI/auto | Detekce cenových anomálií | C / 50 % | ✓ | `price_anomaly_*`, price resolver a QA | Vstupní generátor/admin rozhodování není úplné; M |
| 103 | AI/auto | Confidence a lidské schválení | C / 50 % | ✓ | review statuses, strict/legacy pipeline, QA | Bez veřejného approval UI v root adminu; L |
| 104 | AI/auto | Auditní stopa automatických změn | C / 50 % | — | import meta/review reason/pipeline audit SQL | Bez jednotného event logu a rollbacku; L |
| 105 | AI/auto | Fallback, privacy a admin řízení | C / 50 % | — | deterministické fallbacky existují, AI provider v rootu ne | Chybí policy/consent/admin; L |
| 106 | Marketing | Landing homepage | A / 100 % | ✓ | `/`, `HomeHero`, landing components | Převzít po odstranění klamavé copy |
| 107 | Marketing | Hodnota bez registrace | A / 100 % | ✓ | veřejný feed/search/list localStorage | Převzít |
| 108 | Marketing | SEO základ | C / 50 % | ✓ | metadata, canonical, OG, `searchSeo` tests | Chybí sitemap, robots, structured data a entity landingy; M |
| 109 | Marketing | Sezónní stránky | E / 0 % | — | Nenalezeny | M |
| 110 | Marketing | Sdílené odkazy, referral, QR | D / 20 % | — | referral SQL a „brzy“ UI; clipboard list | Bez aktivního řetězce; L |
| 111 | Marketing | Onboarding | C / 50 % | — | landing a login setup copy | Bez krokového stavu/activation eventu; M |
| 112 | Marketing | Návratovost, progress a cíle | C / 50 % | — | demo streak/zrnka | Bez ověřeného účtového toku a pravidel; L |
| 113 | Marketing | Analytika, aktivace, retence, kohorty | E / 0 % | — | Nenalezen event model/provider v rootu | XL |
| 114 | Marketing | A/B testy a feature flags | E / 0 % | — | Nenalezeno | L |
| 115 | Marketing | CAC, LTV a guardrail metriky | E / 0 % | — | Nenalezeno | L |
| 116 | Marketing | Nedoporučování a poctivé označení reklamy | F / 40 % | — | `HledaniResultsDeck` pozice 2/3 → Sponsored/Partner; `homeCopy`, `nabidkaDetailHelpers` doporučují nákup | P0: odstranit klamavé štítky a nákupní imperativy; M |
| 117 | Admin | Dashboard | C / 50 % | — | `/admin` je chráněný rozcestník | Bez souhrnných dat/CRUD; M |
| 118 | Admin | Nabídky a QA | B / 75 % | — | `/admin/qa`, doménová analýza nad reálným loaderem | Read-only, živá RLS neověřena; M |
| 119 | Admin | Produkty a identita | C / 50 % | — | canonical/duplicate reporty | Bez master produktu a editace; XL |
| 120 | Admin | Obchody, kategorie a značky | E / 0 % | — | Nenalezen CRUD/entity admin | L |
| 121 | Admin | Ceny a obrázky | C / 50 % | — | QA umí číst problémy; mapper ctí approved image key | Root admin nemá editaci; L |
| 122 | Admin | Importy a diagnostika | B / 75 % | — | last-import, duplicate views, metrics API | Read-only; import write je secret API mimo UI; M |
| 123 | Admin | Search/home merchandising | E / 0 % | — | Hardcoded v kódu, ne admin | L |
| 124 | Admin | Účtenky, uživatelé, domácnosti | E / 0 % | — | Nenalezeno | XL |
| 125 | Admin | Gamifikace, marketing, notifikace, SEO | E / 0 % | — | Jen seznam budoucích položek v admin copy | XL |
| 126 | Admin | Analytika, podpora, systémové operace | E / 0 % | — | Health/QA není plný ops/support admin | XL |
| 127 | Admin | Role a oprávnění | A / 100 % | — | session + `admin_users`, 401/403/redirect | Chybí správa rolí a integrační test; core převzít |
| 128 | Admin | Audit, historie, rollback, approval | E / 0 % | — | Nenalezen jednotný admin event model | XL |
| 129 | Bezpečnost | Uživatelská autentizace | A / 100 % | ✓ | Supabase SSR/browser/middleware/callback; AuthProvider tests | E2E a reset hesla chybí |
| 130 | Bezpečnost | Admin autorizace | A / 100 % | — | `requireAdminPage/Api` | Přímé authorization testy doplnit S |
| 131 | Bezpečnost | Validace vstupů | C / 50 % | — | search sanitizer, import shape, price/ID parsers | Import payload bez úplného schema validatoru/rate limitu; M |
| 132 | Bezpečnost | Osobní údaje a GDPR | C / 50 % | — | RLS SQL, statické podmínky | Chybí consent, export, delete, retention a privacy policy; XL |
| 133 | Bezpečnost | Tajné klíče | B / 75 % | — | service role jen server/script, import secret | Živé nastavení a rotace neověřeny; S/M |
| 134 | Bezpečnost | Chybové logy | C / 50 % | — | serializace chyb, console logs | Bez redakce, centralizace a retention; M |
| 135 | Kvalita | Závislosti | B / 75 % | — | lockfile přítomen, instalace lokálně existuje | Bez offline vulnerability auditu; S |
| 136 | Kvalita | Unit/integration testy | A / 100 % | ✓ | `npm test`: 38 souborů, 255/255 | Chybí root browser E2E, DB/RLS testy; M |
| 137 | Kvalita | Typecheck a lint | A / 100 % | ✓ | typecheck 0 chyb; lint 0 chyb/4 warningy | Opravit hook warnings samostatně; S |
| 138 | Kvalita | Production build | X / 50 % | X | Konfigurace existuje, build by zapisoval do `.next` | Read-only omezení; ověřit samostatně |
| 139 | Kvalita | CI konfigurace | E / 0 % | — | Lokálně nebyl nalezen použitelný `.github/workflows` kontrakt | M |
| 140 | Kvalita | Mobilní použitelnost | B / 75 % | — | responsive CSS a mobile-oriented cards | Bez vizuálního/device E2E; M |
| 141 | Kvalita | Cloudflare připravenost | E / 0 % | — | Bez Wrangler/OpenNext configu; pouze Next/Vercel-style runtime | L/XL podle cílového runtime |

## 6. Podrobný audit funkčních oblastí

### 6.1 Základ aplikace

Runtime řetězec je skutečný: `src/app/layout.tsx` sestaví auth a shopping context, `page.tsx` renderuje serverový `HomeFeedView`, navigace používá reálné routy a footer právní route. Error/empty/loading stavy existují uvnitř feedu. Chybí globální `error.tsx`, production build gate, browser E2E a měření výkonu/přístupnosti. Health endpoint kontroluje DB, admin metrics pipeline, ale monitoring není alertovací systém.

### 6.2 Feed

Tok: UI `/` nebo `/hledani` → `HomeFeedView` → `loadHomeOffersFeed` → `fetchOffersForUserFeed` → `fetchOffersForHome` → `offers_visible`/`offers_raw` → public test filter → `runUserFacingOfferPipeline` → loyalty merge → image enrichment → `sortOffersForFeedMode` → mapper/render. Pipeline blokuje nevalidní datum/cenu/identitu, budoucí, expirované a nepublikované řádky; dedupe i sort nemutují vstup. Fallback DB cesta používá stejný search výraz. Chybí pagination a kompletní veřejné filtry.

### 6.3 Vyhledávání

Implementováno je bezpečné ořezání whitespace a LIKE kontrolních znaků, case-insensitive partial `ILIKE`, hledání v extracted/normalized názvu, suggestion API rozšířené o brand, deduplikace suggestions a bezpečný empty/503 stav. Čeština spoléhá na extracted a importem normalizované sloupce. Neexistuje fuzzy search, morfologie, synonyma, historie ani trend model. OCR šum nemá vlastní korekční vrstvu.

### 6.4 Produktová karta a mapper

`mapOfferRowToProductCard` je centrální mapper používaný homepage, hledáním, detailem i seznamem. Cena jde přes `resolveOfferPrice`; obrázek má pořadí `approved_image_key → image_key → candidate → suggested → inference`, takže ruční approved hodnota má před automatikou prioritu. Mapper bezpečně zpracuje null hodnoty a tvoří slug, store, kategorii, promo, validitu a vysvětlení ceny.

Konflikty: `ProductCardData.status` obsahuje produktově nevhodné `buy/wait/not-worth`; veřejné custom karty tento status převádějí do nákupních rad. `ProductCard.tsx` je samostatně testovaný, ale hlavní feed používá vlastní `HomeOfferCarousel`/`HledaniResultsDeck`; vzniká více render kontraktů nad jedním mapperem. Balení není plnohodnotné pole `ProductCardData`. Stabilní identita je offer ID nebo odvozený text, ne produktová entita. Root administrace neumí kartu editovat; pouze data z parser/admin override klíčů se do karty propíší.

### 6.5 Detail a historie

Detail je drawer uvnitř `/hledani`, nalezený pouze v aktuálně načteném feedu. Zobrazuje mapper, cenu, vysvětlení, list action a hardcoded premium/Esterka blok. `fetchRelatedOffersForDetail` a `fetchOfferPriceStatsBatch` existují, ale aktivní detail je nepoužívá. „Historie“ v `historyLinesFromOffer` je odvozena hlavně z aktuálního `price_standard`/heuristik, ne z časové řady. Graf není implementován.

### 6.6 Nákupní seznam

Silný blok: localStorage, cross-tab storage event, Supabase sync, add/remove/quantity, rollback po chybě, merge local/remote, checked local state, grouping a scénáře mají testy. Slabinou je identita konkrétní nabídky, chybějící sdílená domácnost a historie. `/moznosti-reseni` vypočítá tři varianty, ale automaticky předvolí „nejvýhodnější“ a používá doporučovací copy; výpočet lze převzít, UX pravidla ne.

### 6.7 Účty a domácnosti

Email/password registrace, login, logout, callback a session existují. Admin role je ověřena serverově tabulkou `admin_users`. Nejsou implementovány reset hesla, profil editor, preference, domácnost, sdílení, consent evidence ani GDPR export/delete. SQL profil pro leaderboard není uživatelský profilový modul.

### 6.8 Watchlist a upozornění

Watchlist je funkční localStorage/Supabase synchronizace a po úspěšném insertu může zavolat idempotentní beans RPC. Zbytek alert systému neexistuje: žádný limit, snapshot comparison job, scheduler, e-mail/push provider, notification center ani preference.

### 6.9 Fotografické účtenky

V root webové aplikaci nebyl nalezen žádný relevantní UI, datový model, upload, OCR adapter, review, soukromé storage, dedupe nebo historie. OCR letákového parseru nebylo započítáno. Celá oblast je nový XL modul.

### 6.10 Spotřeba a zásoby

Nenalezen model zásob ani spotřeby. Nákupní seznam a cenové scénáře nejsou spotřeba. Chybí všechny vstupy, intervaly, nejistota, double-count ochrana, vratky a waste. Tato oblast závisí na potvrzených účtenkách a domácnosti.

### 6.11 Gamifikace

Aktivní `/zrnka` používá `BeansGameClient` a localStorage demo. Oddělený `useBeans` umí DB RPC, ale stránka jej neimportuje. Leaderboard DB čte, zatímco body/progress jsou lokální; uživatel tak může vidět dva odlišné stavy. SQL má denní idempotenci, ale localStorage lze manipulovat. Odznaky, výzvy, odměny, referral a admin jsou placeholdery.

### 6.12 AI a automatizace

Root obsahuje deterministickou klasifikaci/normalizaci, cenové anomálie, review statuses a import parity. To jsou použitelné automatizační bloky, nikoli plná AI platforma. Chybí confidence model, jednotný human approval workflow, audit event store, privacy policy a admin řízení. Veřejná Esterka není model ani backend — je hardcoded copy nad heuristikami.

### 6.13 Marketing a návratnost

Homepage a value-before-registration fungují. SEO má metadata/canonical/OG pro home/search, ale ne sitemap/robots/schema/seasonality. Referral a odměny jsou skeleton. Neexistuje event taxonomy, consented analytics, activation/retention/cohorts, experiments, flags, CAC/LTV ani guardrails.

### 6.14 Administrace

Root admin je skutečně serverově chráněný, ale převážně read-only. Umí QA, importní historii a duplicate reporty. Nemá CRUD nabídek, produktů, obchodů, kategorií, značek, cen, obrázků, search/home merchandisingu, uživatelů, receipts, gamifikace, marketingu, notifikací, SEO ani podpory. Není audit log, approval ani rollback. Textový seznam budoucích admin funkcí v `/admin` není implementace.

### 6.15 Bezpečnost a kvalita

Auth a admin guard jsou dobré stavební bloky. Import vyžaduje explicitní `IMPORT_SECRET` a server-only service role konfiguraci. Slabiny jsou ruční validace import payloadu, chybějící rate limit, chybějící GDPR workflow, veřejné čtení leaderboardu dle SQL a několik rozdílných Supabase client rolí. Testy/typecheck/lint jsou zelené, ale bez browser E2E, DB/RLS integrace a production build důkazu.

## 7. Prokazatelně funkční bloky vhodné k převzetí

1. `resolveOfferPrice` a `priceModel.test.ts` — centrální role cen, validita, blokace a vysvětlení.
2. `runUserFacingOfferPipeline` + guards/dedupe — veřejná bezpečnost, platnost a duplicity.
3. `sortOffersForFeedMode` — nemutující deterministické řazení.
4. `mapOfferRowToProductCard` + image/price tests — jednotná transformace do UI kontraktu.
5. `sanitizeOfferSearchInput`, query builder a suggestions — stabilní základ hledání.
6. `useShoppingList` + storage/Supabase tests — local-first CRUD a sync.
7. `offerId.ts` + 18 testů — bezpečné BIGINT ID jako decimal string.
8. `buildOffersRawInsertRow` + import parity test — sdílený importní kontrakt.
9. Supabase auth provider/callback a serverový `admin-guard`.
10. CSV export a admin QA/duplicate read modely.

## 8. Částečné implementace

- Veřejné filtry, detail souvisejících nabídek a provenance dat.
- Cenová historie bez runtime UI/calleru.
- Produktová identita pouze přes textové canonical keys.
- Clipboard sdílení seznamu bez sdílené domácnosti.
- Nákupní scénáře bez neutrálního UX a bez úplného optimalizačního modelu.
- Profil SQL bez profile UI; watchlist bez alert systému.
- Remote gamifikace odpojená od aktivní demo stránky.
- SEO bez technického indexačního základu.
- AI/review signály bez kompletního admin approval workflow.
- Root admin jako bezpečný read-only diagnostický panel, ne backoffice.

## 9. Mocky, placeholdery a falešné UI

- `/zrnka`: demo body, demo premium odměna, hardcoded tasks, `soon` referral/challenges.
- Premium/Esterka: CTA a copy bez subscription, entitlementu, modelu nebo personalizace.
- `HledaniResultsDeck`: sponzorovaná a partner pozice vznikají jen pořadím pole, ne obchodními daty.
- Admin „monetization ops“ je pouze seznam textů.
- Hlasové hledání je „připravujeme“ bez funkce.
- Referral SQL a UI „brzy“ nejsou aktivní referral program.

## 10. Rozbité funkce a konflikty

| Závažnost | Nález | Reprodukce/důkaz | Dopad |
|---|---|---|---|
| Kritická produktová | Falešné sponsored/partner označení | `HledaniResultsDeck`: druhý řádek = `SponsoredCard`, třetí = `PartnerCard`; bez příznaku v `OfferRow` | Klamavé reklamní označení a právní/reputační riziko |
| Vysoká | Zákaz doporučování je porušen | `homeCopy.ts`, `HledaniDetailDrawer`, `nabidkaDetailHelpers`: „Esterka doporučuje“, „Kupuj pod“, „Nejvýhodnější“ | Uživatel je tlačen k nákupnímu rozhodnutí |
| Vysoká | Demo a remote zrnka mají různý stav | `/zrnka` používá `BeansGameClient`; `useBeans` není importován | Nekonzistentní body a falešný dojem účtové odměny |
| Střední | Cenová historie v UI není skutečná historie | `historyLinesFromOffer` používá aktuální řádek; snapshot reader nemá caller | Uživatel může zaměnit heuristiku za historickou analýzu |
| Střední | Filtr „soon“ je v napětí s pipeline | user-facing guard budoucí nabídky odstraní, `HledaniResultsDeck` je chce filtrovat | Filtr může být prakticky prázdný |
| Střední | Auto-volba varianty | `MoznostiReseniClient` nastaví variantu 2 při úspoře | Produkt rozhoduje před uživatelem |
| Nízká | React hook dependency warnings | `useWatchlist.ts:77`, `useBeans.ts:111,134,158` | Riziko stale session chování |

## 11. Zcela chybějící bloky

- Fotografická čtečka účtenek včetně OCR, review, privacy a historie.
- Spotřeba, domácí zásoby, expiry estimate a waste.
- Domácnosti, rodinné sdílení a preference.
- Kompletní cenové notifikace a delivery infrastruktura.
- Stabilní produktová entita a referenční integrita napříč historií/watchlistem.
- Kompletní backoffice CRUD, approval, audit log a rollback.
- Marketingová analytika, activation/retention/cohorts a experimentace.
- Production payment/premium/entitlement.
- Technické SEO: sitemap, robots, structured data a sezónní stránky.
- Root browser E2E, DB/RLS integrační testy a CI gate.

## 12. Detail administrace podle veřejných modulů

| Veřejný modul | Admin řízení | Stav |
|---|---|---|
| Feed a publikace | QA read-only, pipeline env flag | Částečné |
| Nabídky | Duplicate/QA report, bez editace | Částečné |
| Produktová identita | Jen diagnostika canonical groups | Částečné |
| Ceny | QA čte anomálie, bez korekčního formuláře | Částečné |
| Obrázky | Mapper čte approved key, root admin jej nemění | Chybí |
| Vyhledávání | Bez synonym, trendů a konfigurace | Chybí |
| Homepage/sponsored | Hardcoded pořadí, bez obchodních dat | Nebezpečné/chybí |
| Seznam | Bez admin potřeby pro core; bez support tooling | Chybí support |
| Účty/domácnosti | Bez admin UI | Chybí |
| Účtenky/spotřeba | Bez modulu | Chybí |
| Zrnka | Bez pravidel/adminu | Chybí |
| Marketing/notifikace/SEO | Jen budoucí text v admin hubu | Chybí |
| Import | Historie/diagnostika read-only; secret API zapisuje | Částečné |
| Role | `admin_users` guard, bez správy rolí | Funkční core |
| Audit/rollback/approval | Nenalezeno | Chybí |

## 13. Testovací a technická připravenost

| Kontrola | Příkaz | Výsledek | Baseline |
|---|---|---|---|
| Root tests | `npm test` | 38 souborů, **255/255 testů prošlo**, 116,09 s | Bez chyby |
| Typecheck | `npx tsc --noEmit --incremental false` | Exit 0, bez chyb | Bez chyby, bez zápisu tsbuild info |
| Lint | `npm run lint` | Exit 0, 0 chyb, 4 warningy | Existující warningy v `useWatchlist` a `useBeans` |
| Build | nespouštěn | X — zapisuje do `.next`, což odporuje read-only omezení | Nehodnocen |
| Git status/větev/commit | `git status`, `git branch`, `git rev-parse` | `fatal: not a git repository` | Prázdná `.git` |

Silné testové oblasti: cenový model, mapper ceny/obrázku, shopping list local/Supabase, normalizace, offer ID, homepage requirements, search suggestions a user-facing pipeline. Slabé: admin auth/RLS, watchlist, gamifikace, route E2E, import failure atomicity, živá DB a přístupnost.

## 14. Deset nejsilnějších bloků

1. Cenový resolver.
2. User-facing validační pipeline.
3. Deduplikace nabídek.
4. Deterministické řazení bez mutace.
5. Mapper `OfferRow → ProductCardData`.
6. Image priority a fallback kontrakt.
7. Search sanitizace a suggestions.
8. Local-first nákupní seznam se Supabase synchronizací.
9. Auth a serverový admin guard.
10. Import row builder a ID kontrakty.

## 15. Deset největších nedostatků

1. Neexistující čtečka účtenek.
2. Neexistující spotřeba a zásoby.
3. Neexistující domácnosti a sdílení.
4. Neexistující notification platforma.
5. Neexistující stabilní produktová entita.
6. Neúplná administrace bez CRUD/auditu/rollbacku.
7. Falešné sponsored/partner pořadí.
8. Doporučovací copy v rozporu s produktem.
9. Cenová historie bez runtime integrace.
10. Chybějící E2E/DB/RLS/CI release gate.

## 16. Deset nejrizikovějších míst

1. `HledaniResultsDeck` — klamavé reklamní štítky podle indexu.
2. `homeCopy`/Esterka — nákupní doporučování a dark-pattern copy.
3. `MoznostiReseniClient` — automatická volba „nejvýhodnější“ varianty.
4. Gamifikace — dual local/remote state a demo odměny.
5. Odvozená produktová identita — kolize napříč historií a watchlistem.
6. Cenová historie — reader bez calleru a neověřené DB schema.
7. Root import — ruční schema validace a bez doložené idempotence/transakce.
8. Více Supabase client rolí — riziko rozdílné session/RLS interpretace.
9. Chybějící GDPR workflow při existujících účtech a leaderboardu.
10. Chybějící production build/E2E gate.

## 17. Co převzít, opravit a vytvořit od začátku

### Bezpečně převzít

Čisté price/guard/dedupe/sort/normalization/ID funkce, mapper, storage helpery, shopping sync queue, search sanitizer, import row builder, auth provider a admin guard — vždy spolu s existujícími testy.

### Vyžaduje opravu před převzetím

Hledání výsledkového decku, Esterka/Premium copy, scénáře s automatickou volbou, zrnka, watchlist session dependencies, detail/history claims, admin hub copy a importní failure boundaries.

### Vytvořit od začátku

Účtenky, spotřebu/zásoby, domácnosti, notifications, event analytics/experiments, produktový master model, kompletní admin backoffice, consent/GDPR workflows a payment/entitlement.

## 18. Prioritizovaný plán zbývající práce

1. **P0, M:** odstranit falešné sponsored/partner označení a veškeré nákupní imperativy; zachovat neutrální porovnání.
2. **P0, M:** uzamknout release gate — build, route smoke, auth/admin 401/403 a DB contract testy.
3. **P1, M:** stabilizovat produktovou identitu a přesně popsat současné canonical keys před DB návrhem.
4. **P1, M/L:** připojit skutečnou cenovou historii, nebo odstranit historické claims do doby, než data existují.
5. **P1, M:** sjednotit gamifikaci na jeden local/remote model; demo odměny oddělit od produktu.
6. **P1, M:** doplnit user profile, password reset, consent a data export/delete minimum.
7. **P1, L:** vytvořit notification/watch backend s preferences, quiet hours a limits.
8. **P2, XL:** navrhnout účtenkový modul (privacy-first upload → OCR → review → confirmed rows).
9. **P2, XL:** na potvrzených účtenkách postavit zásoby/spotřebu s uncertainty a double-count guardem.
10. **P2, XL:** rozšířit chráněný admin na CRUD/approval/audit/rollback podle vzniklých modulů.
11. **P3, L:** event taxonomy, consented analytics, activation/retention/cohorts a feature flags.
12. **P3, M/L:** technické SEO a teprve poté sezónní/marketingové stránky.

Orientační velikosti: stabilizace existujícího jádra M–L; účty/notifications L–XL; účtenky + spotřeba + zásoby několik navazujících XL etap; kompletní administrativa XL; marketing/analytics L–XL. Nejde o jeden bezpečný přepis ani jeden PR.

## 19. Závěr

Šetřík má solidní, testované jádro pro práci s letákovými nabídkami a seznamem. Přítomnost implementace 49,1 % však není totéž jako hotový produkt: prokázaná funkčnost je 32,6 % všech prověřených požadavků a uživatelská připravenost 39,9 %. Nejrychlejší cesta není přidávat další UI. Nejprve je nutné odstranit konfliktní doporučování a falešné reklamní pozice, uzamknout release/test gate a stabilizovat identitu a historii. Účtenky, spotřeba, domácnosti, notifications a kompletní admin jsou samostatné nové produktové moduly.
