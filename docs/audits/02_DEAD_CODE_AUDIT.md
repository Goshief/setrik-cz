# 02 — Audit mrtvého a nepoužívaného kódu Šetříku

Datum auditu: 2026-07-19  
Režim: read-only; jedinou změnou je tento dokument  
Repozitář: `Goshief/setrik-`

## 1. Executive summary

Audit našel **39 logických cleanup kandidátů**. Jedna položka může být malý, neoddělitelný balíček souborů nebo selectorů; počet proto není počet jednotlivých souborů. Rozdělení je **A: 8, B: 6, C: 6, D: 8, E: 11**.

Nejčistší nálezy jsou:

- přesná 710řádková kopie parserové historie bez jediného importu;
- izolovaný parserový `batch-status` podgraf bez runtime i testovacího volajícího;
- nepoužitý deprecated alias;
- nepoužitá runtime závislost `class-variance-authority`;
- deset nereferencovaných výchozích Next/Vercel SVG assetů;
- generované TypeScript a Playwright artefakty;
- zbytek scaffold adresáře obsahující jen vlastní `node_modules`.

Největší blok bezpečného hromadného úklidu tvoří rozdíl mezi lokálním snapshotem a vzdáleným `main`, neúplná lokální Git metadata, 21 aktivních větví a tři velmi široké deployment PR. Proto tento audit nedoporučuje hromadný mazací commit. Každý cleanup musí vzniknout z aktuálního `main` jako malý samostatný PR.

Žádný Next.js `page.tsx` ani `route.ts` nebyl označen jako bezpečně mrtvý pouze proto, že nemá import. App Router je registruje podle souborového systému a API může mít externí volající. Nebyl nalezen ani potvrzený neaktivní env feature flag: nalezené přepínače mají v kódu čtení.

## 2. Metodika, rozsah a limity

### 2.1 Co bylo ověřeno

- inventura `src/`, `scripts/`, `sql/`, `docs/`, `public/` a `parser/leaflet-review-app/`;
- statické i dynamické `import()`/`require()` vazby a aliasy `@/` pro oba Next projekty;
- dosažitelnost od App Router vstupů `page`, `layout`, `route`, `loading`, `not-found` a providerů;
- přesné textové reference exportovaných symbolů v produkčním kódu, testech a `.mts` skriptech;
- CSS Modules: vazba importovaného identifikátoru na `styles.foo` i `styles["foo"]`;
- npm skripty obou `package.json`, ruční testy, E2E a konfigurační vstupy;
- veřejné assety podle názvu v TS/TSX/CSS/MD/JSON;
- env proměnné, komentované importy, deprecated značky a placeholdery;
- SHA-256 duplicitních souborů;
- otevřené PR, aktivní větve a přítomnost reprezentativních kandidátů na vzdáleném `main` přes GitHub plugin.

### 2.2 Limity důkazu

- Lokální `.git` je neúplný/prázdný a `git status` ani lokální historii nelze použít. Stav větví, PR a `main` je proto doložen přes GitHub.
- Statická analýza nevidí externí HTTP klienty, ručně zadávané URL, browser bookmarky ani lokální dvojklik na `.bat`. Takové případy jsou B nebo E, ne A.
- Veřejný asset může být načítán přímou URL mimo repo. Skupina A u výchozích SVG platí pro runtime doložitelný z repozitáře; před smazáním se má ještě zkontrolovat access log, pokud existuje.
- SQL není runtime importní graf. Migrace jsou posuzované jako historie schématu, nikoli jako běžný mrtvý kód.
- `node_modules`, `.next`, `*.tsbuildinfo`, Playwright výstupy a `.vercel` jsou lokální artefakty; jejich přítomnost v pracovním adresáři neznamená, že jsou verzované.

## 3. GitHub, větve a otevřené PR

Vzdálený default branch je `main`; ověřený HEAD je `80764ea63be57dd148500c3b6b30cd26adc037c6` (`Fix homepage layout to match retail mockup`, 2026-06-25).

GitHub vrací **21 větví**: `main`, `backup-before-vercel-rollback-2026-07-13`, `chore/extend-test-offers-to-year-end`, `chore/remove-vercel-dependency`, `fix/diagnostic-endpoints`, `fix/env-and-vercel-cleanup`, `fix/footer-legal-pages`, `rescue/cloudflare-stable`, `seo-live-offer-pages`, `setrik-current`, `stav-25-6-2026`, `tmp-noop` a devět Dependabot větví.

Otevřeno je pět PR:

| PR | Stav | Relevance k dead-code auditu |
|---|---|---|
| #10 `chore/extend-test-offers-to-year-end` | 2 commity, jen nový admin skript | Kandidáty níže nepoužívá ani neodstraňuje. |
| #11 `fix/footer-legal-pages` | 1 commit, jen `SiteFooter.tsx` | Kandidáty níže neřeší; podle novějších commitů na `main` je samo kandidátem na uzavření, ne na merge. |
| #14 `chore/remove-vercel-dependency` | 40 commitů, 38 souborů | Potvrzuje záměr odstranit Vercel pozůstatky, ale je příliš široké pro bezpečný cleanup důkaz. |
| #15 `fix/env-and-vercel-cleanup` | 54 commitů, přes 60 souborů | Mění env, Vercel i deployment; nesmí být použito jako automatická autorita ke smazání lokálních vazeb. |
| #19 `fix/diagnostic-endpoints` | draft, 115 commitů, přes 70 souborů | Mění mimo jiné `hledaniPage.module.css` a `src/test-env.ts`; proto jsou dotčené položky E nebo výslovně zachované. |

Reprezentativní kandidáti potvrzení přímo na vzdáleném `main`: `ProductCard.tsx`, `ProductShoppingBar.tsx`, `productCardToOfferRow.ts`, `useBeans.ts`, `fetchOfferPriceStatsBatch.ts`, `fetchRelatedOffersForDetail.ts`, `offerPriceBreakdown.ts`, `savingsFromProductCard.ts`, `stapleBasketOfferSort.ts`, `page.module.css`, `homeLanding.module.css`, `ShoppingListClient.module.css`, `OfferDetail.module.css`, `AuthNav.module.css`, `homeCopy.ts`, `package.json` a `public/vercel.svg`.

Parserový strom `parser/leaflet-review-app` na `main` není; parserové závěry se vztahují k lokálnímu snapshotu. Žádný otevřený PR nemá v seznamu změněných souborů parserové dead-code kandidáty.

## 4. Rozdělení podle kategorií A–E

| Kategorie | Význam | Počet |
|---|---|---:|
| A — Bezpečně odstranitelná | Jasný důkaz nepoužití v aktuálním runtime/test registru | 8 |
| B — Pravděpodobně odstranitelná | Bez nalezeného použití, ale malé riziko ručního/dynamického nebo budoucího použití | 6 |
| C — Historický artefakt | Není runtime, ale nese historii, migrační nebo provozní kontext | 6 |
| D — Zastaralá implementace | Aktivní tok používá novější řešení | 8 |
| E — Nejasné použití | Statika nestačí nebo položku drží externí/ruční/testovací tok | 11 |
| **Celkem** | **Logické cleanup jednotky** | **39** |

## 5. Souhrnná tabulka

| Soubor / položka | Typ | Důvod | Důkaz nepoužití | Riziko odstranění | Kategorie | Doporučení |
|---|---|---|---|---|---|---|
| `parser/.../components/history/local-history-view.tsx` | Komponenta | Přesná kopie aktivní route | 0 importů; stejný SHA-256 `79C6FAE…` a 710 řádků jako `app/history/page.tsx` | Nízké | A | Odstranit samostatným parser PR |
| `parser/.../lib/ui/batch-status.ts` + `lib/db/types.ts` | Utility/type podgraf | Izolovaný podgraf | `batchStatusLabel` nemá reference; `db/types.ts` používá pouze tento soubor; zbývající typy nemají reference | Nízké | A | Odstranit společně, spustit parser typecheck |
| `buildProductReviewCardVm` | Deprecated export | Alias nahrazen kanonickou funkcí | Deklarace v `product-card-view-model.ts:237`; jediný výskyt; runtime i testy používají `buildProductCardVm` | Nízké | A | Odstranit jen alias |
| `class-variance-authority` | npm dependency | Balíček se nikde neimportuje | Jediný výskyt mimo lock je `package.json`; žádné `cva(` | Nízké | A | Odebrat dependency a aktualizovat lock |
| Výchozí `next.svg`, `vercel.svg`, `file.svg`, `globe.svg`, `window.svg` v obou `public/` | Assety | Starter soubory bez referencí | 10 souborů; názvy nenalezeny v TS/TSX/CSS/MD/JSON; dvojice mají shodné SHA | Nízké | A | Odstranit jako jeden assets PR |
| Root + parser `tsconfig.tsbuildinfo` | Build cache | Generovaný výstup | Ignorováno přes `*.tsbuildinfo`; nevstupuje do buildu | Nízké | A | Odstranit z workspace/indexu, ponechat ignore |
| Parser `playwright-report/` + `test-results/` | Test artefakty | Generované výsledky | Jen `index.html` a `.last-run.json`; Playwright je znovu vytvoří | Nízké | A | Odstranit a doplnit ignore, pokud jsou verzované |
| `parser/leaflet-next-scaffold/node_modules/` | Opuštěný scaffold/cache | Adresář nemá vlastní zdroj ani manifest | 53 položek, všechny pod `node_modules`; žádný import ani package entry | Nízké | A | Odstranit lokální artefakt |
| Nepoužité root exporty v aktivních modulech | Utility/exporty | Symboly mají jediný výskyt | `nearDuplicatePairs`, `parseHomeOffersSort`, 4 display helpery, `parseOfferIdFromSlugParam`, `toggleWatchlistId`, `FilterType`; žádný další přesný výskyt | Nízké–střední | B | Rozdělit podle modulu, potvrdit API kompatibilitu |
| Nepoužité parser exporty v aktivních modulech | Utility/exporty | Symboly mají jediný výskyt | `pickEventDayKey`, `IntakeUploadFailureBody`, `DbGenerationRequestStatus`, `DbImageStatus`, `workflowStatusIsActive`, `getParserPromptsFilePathForDiagnostics`, `prettyImageReviewStatus`, `reviewRowStatusLabelCs` | Nízké–střední | B | Malé PR po jednom modulu |
| `start-dev.bat` | Dev launcher | Druhá, méně robustní varianta | Bez reference; README odkazuje jen `run-dev.cmd`; oba spouštějí `npm run dev` | Nízké–střední | B | Ověřit, že nejde o lokální shortcut, pak odstranit |
| `homeLanding.module.css`: `feedSection`, `feedHeading`, `feedLead` | CSS selectors | Žádný importující komponent je nepoužívá | AST kontrola 73 selectorů, 3 bez `landing.*` použití | Nízké | B | Samostatný CSS PR |
| `AuthNav.module.css`: `.muted` | CSS selector | Nepoužitý selector | 6 selectorů, `styles.muted` nikde není | Nízké | B | Přidat k malému CSS PR |
| `offerPriceBreakdown.ts`, `savingsFromProductCard.ts`, `stapleBasketOfferSort.ts` | Utility soubory | Žádný runtime ani testovací import | 0 příchozích importů; pouze `savingsFromProductCard` je zmiňován ve staré dokumentaci | Střední | B | Ověřit produktové rozhodnutí, pak odstranit jako 3 oddělené PR |
| `parser/.../vercel-logs.jsonl` | Provozní log | Není runtime vstup | 419 902 B, poslední změna 2026-03-26; žádná reference | Střední | C | Archivovat dle retention pravidla, necommitovat |
| Root `sql/001`–`034` | Migrační historie | Nejde o runtime importy | Číslovaná ruční migrační řada; README ji popisuje jako SQL historii | Vysoké | C | Nemazat; vytvořit schema manifest |
| Parser `20250324120000_leaflet_admin.sql` | Historická baseline | Konfliktní alternativní schema | Zakládá `imports`, `offers_raw`, `offers_quarantine` s UUID tvarem odlišným od root řady | Kritické | C | Nemazat; označit historická/nespouštět |
| `sql/035_user_shopping_list_consolidated.sql` | Alternativní bootstrap | Není následná migrace 027+034 | Vlastní guard hlásí, že při existující tabulce se neaplikuje; alternativní install cesta | Vysoké | C | Nemazat; dokumentovat přesný účel |
| Starší audity/plány (`AUDIT_24…`, `REVIZE_KROKY_1_24.md`, `PLAN_KROKU_OPRAVY.md`) | Dokumentace | Stavové snapshoty bez jednoznačné platnosti | Popisují starší soubory/toky; novější audit je datovaný 2026-07-19 | Nízké | C | Přidat datum a banner „historické“, ne mazat |
| `product-types/` master image source | Asset historie/workflow | Není přímo servírovaný runtime | README jej označuje jako „master source“; `butter.png.png` a `cheese.png.png` jsou byte-identické s public kopiemi | Střední | C | Nemazat bez rozhodnutí o asset pipeline |
| `ProductCard.tsx` + `ProductCard.module.css` + render test | Stará UI komponenta | Aktivní feed renderuje jiné karty | Komponentu importuje jen `ProductCard.render.test.tsx`; runtime používá `HledaniResultsDeck`, `HledaniOfferCards`, `HomeOfferCarousel`; dokumentace ji stále vydává za aktivní | Střední | D | Odstranit komponentu, test a opravit docs v jednom PR |
| `ProductShoppingBar.tsx` + `productCardToOfferRow.ts` | Stará UI adaptace | Nahrazena přímým předáním `OfferRow` | Dvojice používá jen sama sebe; aktivní `HomeOfferCarousel` a `HledaniDetailDrawer` volají `OfferShoppingActions` přímo | Nízké–střední | D | Odstranit společně |
| `src/hooks/useBeans.ts` | Hook | Aktivní stránka ho nepoužívá | 0 importů; `BeansGameClient.tsx` používá přímo `beansGameStorage`; hook obsahuje samostatnou remote implementaci | Střední | D | Nejdřív rozhodnout remote Zrnka; pak odstranit nebo znovu zapojit |
| `fetchRelatedOffersForDetail.ts` + 95 selectorů v `OfferDetail.module.css` | Stará detailová implementace | Detail byl nahrazen search drawerem | Fetcher má 0 volajících; `/nabidky/[slug]` redirectuje na `/hledani?nabidka=…`; z 99 CSS selectorů používá `not-found.tsx` jen 4 | Střední | D | Zachovat 4 not-found styly, zbytek odstranit samostatně |
| 54 selectorů v `src/app/page.module.css` | Historické homepage/tabulkové CSS | Starší homepage a tabulka již nejsou renderované | AST: 111 selectorů, 54 bez použití; názvy `offersTable`, `filtersForm`, `shoppingSummary`, starý `hero` | Střední | D | Odstraňovat po blocích s vizuálním smoke testem |
| 34 selectorů v `ShoppingListClient.module.css` | Historické CSS | Starší verze nákupní karty | AST: 148 selectorů, 34 bez použití; aktivní komponenta používá novou `layoutPanel`/`hero*` sadu | Střední | D | Jeden úzký shopping-list CSS PR |
| `README.md`, `FUNKCE.md`, `SHRNUTI_APLIKACE.md`, `HISTORIE_CEN.md`, `UKOLY.md`, `REVIZE_KROKY_1_24.md` — tvrzení o `/prehled` | Zastaralá dokumentace | Popisuje odstraněné UI jako aktuální | `src/app/prehled/page.tsx` pouze redirectuje na `/hledani`; `OffersTable.tsx` v repu není; `savingsKcForProduct` je bez importu | Nízké | D | Aktualizovat tvrzení, ne mazat celé dokumenty |
| `HOME_CTR_V` v `homeCopy.ts` | Copy varianta | Nevybraný redesign export | Přesný symbol má jen deklaraci; aktivní komponenty jej neimportují | Nízké–střední | D | Odstranit až po potvrzení produktového copy ownera |
| `fetchOfferPriceStatsBatch.ts` | DB reader | Runtime je odpojený, ale může být plánovaná historie cen | 0 volajících; dokumentace a `sql/025` jej stále uvádějí; DB kontrakt je neověřený | Vysoké | E | **NEJISTÉ — ruční rozhodnutí**, nemazat nyní |
| `lib/dashboard/kpi-truth.ts` | Test-only utility | Není v runtime | Používá jej `test-dashboard-kpi-truth-contract.mts`; npm script je součást `test:stabilization` | Střední | E | Nemazat, dokud nebude odstraněn/nahrazen kontraktní test |
| OFF client/service/candidate pipeline | Script-only backend modul | Není dosažitelný z Next runtime | `open-food-facts-client.ts` → service → pipeline; používají je npm testy a `e2e:orion` | Vysoké | E | Nemazat; jde o explicitní operační nástroj |
| `test-admin-diagnostics-utils.mts`, `test-generation-requests-previews.mts` | Test skripty | Nejsou v `package.json` ani dokumentaci | 0 referencí; oba stále kontrolují existující route/panel zdroj | Střední | E | **NEJISTÉ** — buď registrovat, nebo odstranit po ručním spuštění |
| Root/parser `.vercel/project.json` + parser `vercel.json` | Deployment config | Může být starý, ale stále váže dva projekty | `.vercel` je ignorované; parser config říká `framework: nextjs`; PR #14/#15/#19 řeší Vercel širším způsobem | Vysoké | E | **NEJISTÉ** — pouze evidovat; rozhodnutí deployment ownera |
| `.env.example` + `env.example` | Konfigurační dokumentace | Dvě divergentní šablony stejného účelu | Rozdílné SHA i klíče; README ukazuje jen `env.example`; `.env.example` navíc dokumentuje pipeline mode | Střední | E | Sloučit až po env kontraktu; nic nemazat naslepo |
| `AUTH_SETUP.md` + `KONFIG_AUTH.md` | Duplicitní dokumentace | Překrývající se auth návody | README odkazuje `KONFIG_AUTH`, `SHRNUTI_APLIKACE` odkazuje `AUTH_SETUP`; oba mají živé konzumenty | Nízké–střední | E | Vybrat kanonický dokument a druhý změnit na redirect/odkaz |
| Parser `/audit` | Opuštěný prototyp route | Placeholder bez datového modelu | Mimo `PRIMARY_NAV_ITEMS`; odkazuje na neexistující `lib/audit/audit-event-model.ts` a `/local-history` | Střední | E | **NEJISTÉ** — route je přesto přímo dostupná; rozhodnout skrýt/dokončit |
| Parser `/settings` | Placeholder route | Nemá funkční nastavení | Je v primary nav; text říká „přibude později“ a jen vypisuje plán | Střední | E | Nemazat bez UX rozhodnutí; spíš skrýt z nav nebo dokončit |
| Redirect routy `/prehled`, `/mapa`, `/nabidkova-karta`, `/nabidka/[id]`, `/nabidky/[slug]` | Compatibility routes | Nemají vlastní UI | Všechny pouze redirectují do `/hledani` nebo `/muj-nakupni-seznam` | Vysoké | E | **NEJISTÉ** — ověřit analytics, externí odkazy a SEO před odstraněním |
| 4 selectory v `hledaniPage.module.css` | CSS selectors | Lokálně bez použití | `cardOrganic`, `cardRow`, `cardCheckboxLabel`, `cardCheckbox` nemají lokální accessor; soubor ale mění draft PR #19 | Střední | E | Počkat na rozhodnutí PR #19 a znovu přepočítat |

## 6. Detailní poznámky k importnímu grafu

### 6.1 Runtime nedosažitelné produkční soubory

Po odečtení testů, script entrypointů a generovaných souborů je od App Router runtime nedosažitelných 16 relevantních zdrojových/CSS souborů:

- parser: `components/history/local-history-view.tsx`, `lib/dashboard/kpi-truth.ts`, `lib/db/types.ts`, `lib/product-types/image-candidate-pipeline.ts`, `open-food-facts-client.ts`, `open-food-facts-service.ts`, `lib/ui/batch-status.ts`;
- root: `ProductCard.tsx` + CSS, `ProductShoppingBar.tsx`, `useBeans.ts`, `fetchOfferPriceStatsBatch.ts`, `fetchRelatedOffersForDetail.ts`, `offerPriceBreakdown.ts`, `productCardToOfferRow.ts`, `savingsFromProductCard.ts`, `stapleBasketOfferSort.ts`.

To není automatický seznam ke smazání. `kpi-truth` je test-only; OFF pipeline je script-only; cenová historie může být rezervovaná funkce. Právě proto mají kategorii E.

### 6.2 Routy a route handlery

- Všechny nalezené `page.tsx` a `route.ts` jsou Next.js filesystem entrypointy.
- Žádný route handler není A ani B. Nepřítomnost frontendového `fetch("/api/…")` nedokazuje nepoužití externím klientem.
- `/audit` a `/settings` jsou evidované jako prototypy E, protože jsou přímo dostupné.
- Redirect routy jsou E, protože mohou zachovávat staré bookmarky a indexované URL.
- Server action s direktivou `use server` nebyla nalezena.

### 6.3 Feature flagy a env

Potvrzené přepínače mají čtení v kódu: `NEXT_PUBLIC_OFFERS_PIPELINE_MODE`, `LEAFLET_PARSE_MOCK`, `EXTRACTION_PROVIDER`, `ALLOW_NON_TRANSACTIONAL_FALLBACK`, `LEAFLET_PROMPTS_USE_FILE`, `LEAFLET_PROMPTS_ALLOW_FILE_FALLBACK`, `LEAFLET_PROMPTS_PATH`, `DASHBOARD_DEBUG_METRICS`, `E2E_ORION_ALLOW_WRITE` a `IMPORT_SECRET`.

Audit proto **nenašel žádný bezpečně mrtvý feature flag**. Problémem je místo toho neúplná dokumentace: env šablony nepokrývají většinu parserových a provozních proměnných.

### 6.4 Komentovaný kód

Hledání zakomentovaných `import`/`export` deklarací nevrátilo žádný potvrzený kandidát. Komentáře `legacy` v importu, karanténě a lokální historii popisují kompatibilitu uložených dat a nesmějí být odstraněny jako „mrtvý komentář“ bez datové migrace.

## 7. Styling audit

Nebyl nalezen celý nepoužitý `.css` soubor. Nalezeny byly nepoužité selector bloky:

| CSS modul | Všechny selectory | Bez statického použití | Hodnocení |
|---|---:|---:|---|
| `hledaniPage.module.css` | 83 | 4 | E — soubor mění PR #19 |
| `homeLanding.module.css` | 73 | 3 | B |
| `page.module.css` | 111 | 54 | D — stará homepage/tabulka |
| `ShoppingListClient.module.css` | 148 | 34 | D — starší layout |
| `OfferDetail.module.css` | 99 | 95 | D — detail redirectuje; 4 styly drží not-found |
| `AuthNav.module.css` | 6 | 1 | B |
| `ProductCard.module.css` | 21 | 3 | D — celý komponent je test-only |

`globals.css` v rootu a parseru nebyly označeny: globální/tagové/Tailwind selektory nelze bezpečně vyhodnotit stejným modulem a statická kontrola v nich nenašla přesvědčivý samostatný mrtvý blok.

## 8. Skripty

Root má pět skriptů a všechny jsou registrované v `package.json`: `dev.mjs`, `clean-next.mjs`, `import-sample.ts`, `backfill-offers-raw.ts`, `verify-classify-import.ts`.

Parser má 46 `.mts` skriptů. Čtyřicet čtyři jsou přímo uvedené v parserovém `package.json` nebo jsou součástí složeného npm příkazu. Dva nemají registraci ani dokumentační referenci:

- `scripts/test-admin-diagnostics-utils.mts`;
- `scripts/test-generation-requests-previews.mts`.

Oba testují stále existující zdrojové soubory, proto nejde o bezpečný odpad. Ruční ověření má rozhodnout mezi registrací a odstraněním.

`backfill-offers-raw.ts` a `e2e-orion-flow.mts` mohou zapisovat do DB. Nejsou mrtvé a nesmějí být součástí cleanup PR jen proto, že se nespouštějí při buildu.

## 9. SQL: co není dead code

### Aktivní/historická migrační řada

- `sql/001`–`034` jsou ručně číslované migrace, reporty a schema poznámky.
- `parser/leaflet-review-app/supabase/migrations/202603…` jsou inkrementální parserové migrace.

### Konfliktní nebo alternativní definice

- `parser/.../20250324120000_leaflet_admin.sql` je stará parser baseline s UUID variantou tabulek.
- `sql/001_imports_and_quarantine.sql` představuje jiný ID kontrakt.
- `sql/025_offer_price_snapshots.sql` závisí na neověřeném history/import ID kontraktu.
- `sql/035_user_shopping_list_consolidated.sql` je alternativní bootstrap, ne běžná další migrace.

### Jednorázové/reportovací SQL

- `017_backfill_report_queries.sql` a `019_backfill_verification_report.sql` jsou kontrolní dotazy.
- `019_backfill_offers_raw.sql` ve skutečnosti pouze odkazuje na npm backfill a vrací instrukci.
- `009` a `010` jsou reportovací view.

**Závěr:** žádný SQL soubor není A ani B. Historie je nekonzistentní, ale právě proto se nesmí mazat před vytvořením živého schema manifestu a ověřením aplikovaných migrací.

## 10. Dokumentace

Dokumentační problém není především počet souborů, ale nerozlišená časová platnost:

- `README.md`, `FUNKCE.md` a `SHRNUTI_APLIKACE.md` popisují `/prehled` jako samostatnou aktivní obrazovku, zatímco route pouze redirectuje;
- `REVIZE_KROKY_1_24.md` odkazuje na neexistující `OffersTable.tsx`;
- `UKOLY.md` označuje použití `savingsKcForProduct` za hotové, ale symbol nemá volajícího;
- `HISTORIE_CEN.md` popisuje `fetchOfferPriceStatsBatch`, který runtime nevolá;
- dva auth návody a dvě env šablony mají různé živé konzumenty a nelze jednu variantu jen smazat;
- starší audity mají zůstat jako historie, ale potřebují datum a viditelný status.

## 11. Bezpečně odstranitelné položky

Pro jeden cleanup PR se vždy vybere pouze jeden bod:

1. `parser/leaflet-review-app/components/history/local-history-view.tsx`.
2. `parser/leaflet-review-app/lib/ui/batch-status.ts` spolu s nyní osiřelým `lib/db/types.ts`.
3. Deprecated alias `buildProductReviewCardVm`.
4. Dependency `class-variance-authority` a odpovídající lock záznam.
5. Deset nereferencovaných starter SVG assetů.
6. Verzované/generované `*.tsbuildinfo`, pokud jsou skutečně v indexu.
7. Verzované Playwright reporty/výsledky a následné ignore pravidlo.
8. `parser/leaflet-next-scaffold/node_modules/` jako lokální artefakt.

Kategorie A neznamená povolení k okamžitému smazání v tomto auditu. Znamená nejvyšší míru statické jistoty pro budoucí samostatný PR.

## 12. Položky vyžadující ruční kontrolu

- všechny položky E;
- `start-dev.bat`, protože může být spouštěný mimo repo dvojklikem;
- nepoužité exporty v aktivních modulech, pokud mají nezdokumentované externí konzumenty;
- `fetchOfferPriceStatsBatch.ts` a navazující SQL/history záměr;
- `useBeans.ts`, dokud není rozhodnuto, zda Zrnka mají přejít na remote režim;
- parser OFF pipeline, protože jde o explicitní npm/E2E nástroj;
- dva neregistrované parser testy;
- redirect routy po kontrole access logů, SEO a externích odkazů;
- všechny Vercel binding/config soubory po rozhodnutí deployment ownera;
- `hledaniPage.module.css` po uzavření nebo přestavění PR #19;
- env a auth dokumentační dvojice.

## 13. Soubory, které se nesmí mazat bez dalšího ověření

- celý `sql/` a `parser/leaflet-review-app/supabase/migrations/`;
- `src/test-env.ts`, protože jej přímo registruje `vitest.config.ts:13` a mění jej PR #19;
- `next-env.d.ts` v obou aplikacích; jde o Next/TypeScript generovaný vstup, ne mrtvý soubor;
- `parser/.../lib/dashboard/kpi-truth.ts`, dokud existuje npm test `test:dashboard-kpi-truth-contract` a `test:stabilization`;
- OFF client/service/pipeline a `e2e-orion-flow.mts`;
- `product-types/` master image zdroje;
- `.vercel/project.json` a parser `vercel.json` bez rozhodnutí deployment ownera;
- všechny `page.tsx`, `route.ts`, redirect routy a filesystemové App Router konvence;
- compatibility větve `setrik-current`, `stav-25-6-2026`, `backup-before-vercel-rollback-2026-07-13` a `rescue/cloudflare-stable`; branch cleanup není součástí tohoto úkolu;
- starší audity a SQL poznámky, dokud nebudou označeny jako historické a nahrazeny kanonickým indexem.

## 14. Doporučené malé cleanup balíčky

Každý bod níže je samostatný PR; body se nemají spojovat.

### Balíček 1 — starter assety

- odstranit deset nereferencovaných `next.svg`, `vercel.svg`, `file.svg`, `globe.svg`, `window.svg`;
- ověřit `npm run build` v rootu i parseru;
- bez změn CSS, deploymentu nebo obrázkové pipeline.

### Balíček 2 — přesná kopie parser historie

- odstranit pouze `components/history/local-history-view.tsx`;
- ověřit parser typecheck, lint a `/history` smoke;
- neměnit aktivní `app/history/page.tsx`.

### Balíček 3 — izolované parser typy

- odstranit `lib/ui/batch-status.ts` a `lib/db/types.ts`;
- ověřit parser typecheck a všech 44 registrovaných script entrypointů alespoň importním scanem.

### Balíček 4 — jedna nepoužitá dependency

- odebrat pouze `class-variance-authority`;
- aktualizovat lockfile;
- root install/build/test.

### Balíček 5 — malé CSS

- pouze `homeLanding.module.css` tři selectory a `AuthNav.module.css` jeden selector;
- vizuální smoke homepage a přihlášení;
- neměnit `hledaniPage.module.css`, které je v PR #19.

### Balíček 6 — zastaralý ProductShopping adapter

- `ProductShoppingBar.tsx` + `productCardToOfferRow.ts`;
- ověřit `HomeOfferCarousel` a `HledaniDetailDrawer` testy;
- neměnit aktivní `OfferShoppingActions`.

### Balíček 7 — starý ProductCard

- komponenta, CSS, její render test a přesně související nepravdivé dokumentační odkazy;
- před PR potvrdit, že žádná cílová větev jej nechce obnovit;
- neměnit aktivní `ProductCardData` a `mapOfferToProductCard`.

### Balíček 8 — starý detail

- odstranit `fetchRelatedOffersForDetail.ts`;
- z `OfferDetail.module.css` zachovat čtyři třídy používané `not-found.tsx`;
- smoke `/nabidka/[id]`, `/nabidky/[slug]` a `/hledani?nabidka=…`.

### Balíček 9 — homepage CSS po blocích

- jeden PR pouze pro 54 nepoužitých selectorů `page.module.css`;
- vizuální desktop/mobile smoke;
- nespojovat s copy ani komponentami.

### Balíček 10 — shopping-list CSS

- jeden PR pouze pro 34 nepoužitých selectorů;
- smoke prázdného/plného seznamu a mobilního layoutu.

### Balíček 11 — dokumentace `/prehled`

- bez změny runtime;
- opravit pouze tvrzení o `/prehled`, `OffersTable.tsx`, savings helperu a history readeru;
- staré audity označit datem, nikoli smazat.

### Balíček 12 — test artefakty a ignore

- pouze generované Playwright/TypeScript výstupy;
- nejdřív ověřit, zda jsou verzované na čistém clone;
- žádné změny testů samotných.

## 15. Rizika cleanupu

1. **Branch drift:** `setrik-current` je silně divergentní a `tmp-noop` je napřed o desítky commitů; starší větev může mít konzumenta, který na `main` není.
2. **Široké PR:** #14, #15 a draft #19 míchají deployment s aplikačním kódem. Cleanup se na ně nesmí nabalovat.
3. **Filesystem routing:** odstranit route podle importního grafu by byla chyba.
4. **Externí API:** API route může být používána cronem, admin skriptem nebo integrací mimo repo.
5. **CSS dynamika:** AST pokrývá přímé accessory, nikoli libovolně sestavený název; proto velké bloky nejsou A.
6. **DB historie:** konfliktní SQL je rizikové právě jako důkaz historie; smazání by zhoršilo rekonstrukci živého schématu.
7. **Dokumentace jako jediný runbook:** zastaralý dokument může zároveň obsahovat jediný provozní detail. Nejdřív konsolidovat, potom mazat.
8. **Lokální Git:** bez úplného `.git` nelze bezpečně prokázat, co je uživatelská necommitnutá práce.

## 16. Jediný doporučený první cleanup úkol

### Odstranit nereferencované výchozí Next/Vercel SVG assety v samostatném PR z aktuálního `main`

Přesný rozsah:

- `public/{next,vercel,file,globe,window}.svg`;
- stejné soubory v `parser/leaflet-review-app/public/`, pouze pokud parser bude v cílové větvi PR přítomen.

Proč právě toto:

- žádný soubor nemá referenci v TS, TSX, CSS, dokumentaci ani konfiguraci;
- jde o statické starter assety, ne o produktové obrázky, SQL, routy nebo deployment config;
- změna nevyžaduje DB, backend, administraci ani infrastrukturu;
- lze ji snadno ověřit buildem a vizuálním smoke testem;
- PR zůstane malý a nezávislý na rozpracovaných funkcích.

Pokud čistý clone ukáže, že parserový strom ani generované soubory nejsou na `main`, první PR se omezí jen na pět root assetů. Do stejného PR se nemá přidávat dependency, CSS ani dokumentace.
