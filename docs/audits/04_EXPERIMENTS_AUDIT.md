# 04 — Audit experimentů a opuštěných pokusů projektu Šetřík

Datum auditu: 2026-07-20  
Režim: read-only analýza; bez mazání, zapínání, nasazení, merge, změny flagů, env nebo databáze  
Repozitář: `Goshief/setrik-`

## 1. Executive summary

Audit eviduje **27 experimentálních nebo historicky experimentálních skupin**: **A: 5, B: 4, C: 3, D: 7, E: 8**. Do součtu nejsou zahrnuty běžné testy, číslované SQL migrace, kompatibilní redirecty ani fallbacky, které jsou zjevně součástí podporovaného runtime kontraktu.

Nejdůležitější závěry:

- Největší nejasnost je původ celého `parser/leaflet-review-app`: lokálně jde o rozsáhlou aplikaci s reálnou DB, routami a desítkami testů, ale na vzdáleném `main` (`80764ea`, 2026-06-25) tento strom není. Bez dohledatelné větve nebo PR nelze bezpečně rozhodnout, zda jde o produkt, interní nástroj, nebo nepublikovaný experiment.
- Premium, Esterka a Zrnka jsou uživatelsky dosažitelné prototypy. UI a copy jsou aktivní, ale subscription/entitlement, personalizovaný model a úplný odměnový tok chybí. Největší riziko ponechání je produktový slib, který runtime neumí splnit.
- `buildHomepageVerifiedStoragePreview` je aktivní experiment nad reálnými nabídkami. Předsazuje šest produktových identit a tím mění výsledek obecného řazení; má unit test, ale nemá experiment ID, metriku úspěchu ani kill criterion.
- `LEAFLET_PARSE_MOCK` je hodnotný vývojový režim, ne odpad. Bez OpenAI/Gemini klíče se však mock zapne implicitně a `/api/parse-lidl-page` vrátí osm syntetických nabídek. Před dokončením chybí tvrdá ochrana před záměnou mocku za reálnou extrakci.
- Produkční feed má dvě aktivní fallback vrstvy do `offers_raw`; druhá může po vyfiltrování všeho vrátit původní raw data. To není bezpečný demo fallback, ale dočasná provozní politika, o níž musí rozhodnout vlastník.
- Nejčistší kandidáti na odstranění jsou `components/review/_tmp.txt`, lokální logy/screenshoty po retenční kontrole, nepoužitá copy varianta `HOME_CTR_V`, nahrazený root ProductCard-first UI tok, vzdálená větev `tmp-noop` a nahrazený PR #11.

### Co audit záměrně neoznačuje jako experiment

- `*.test.*`, `e2e/*.spec.ts` a registrované `test-*.mts` jsou testovací infrastruktura, nikoli automaticky odpad.
- Root `sql/001`–`035` a parserová SQL baseline jsou historické databázové artefakty; audit je nepovažuje za rychlé pokusy a nic s nimi nenavrhuje provádět.
- `NEXT_PUBLIC_OFFERS_PIPELINE_MODE`, `EXTRACTION_PROVIDER`, `ALLOW_NON_TRANSACTIONAL_FALLBACK`, `LEAFLET_PROMPTS_*`, `DASHBOARD_DEBUG_METRICS` a `E2E_ORION_ALLOW_WRITE` mají aktivní čtení v kódu. Nebyl nalezen dlouhodobě vypnutý, bezpečně mrtvý flag.
- Velké zakomentované implementační bloky ani zakomentované aktivní importy nebyly nalezeny. Rozpracovanost je vyjádřena routami, copy, fallbacky, odpojenými moduly a větvemi.

## 2. Rozsah a důkaz historie

Lokální `.git` není použitelný (`fatal: not a git repository`), proto přesné lokální file-level commity nelze určit. Přibližné stáří je odvozeno z lokálních časů souborů, vazeb v kódu a vzdálené GitHub historie.

GitHub potvrzuje private repo, default branch `main` a head commit [`80764ea` — Fix homepage layout to match retail mockup](https://github.com/Goshief/setrik-/commit/80764ea63be57dd148500c3b6b30cd26adc037c6) z 2026-06-25. Lokální snapshot obsahuje změny až z 2026-07-19. Parserový strom na vzdáleném `main` nalezen nebyl.

Otevřené PR relevantní pro experimenty jsou [#10](https://github.com/Goshief/setrik-/pull/10) (skript nad test/demo daty), [#11](https://github.com/Goshief/setrik-/pull/11) (starý footer hotfix) a draft [#19](https://github.com/Goshief/setrik-/pull/19) (diagnostické endpointy, 115 commitů). V seznamu větví jsou mimo jiné `backup-before-vercel-rollback-2026-07-13`, `setrik-current`, `stav-25-6-2026`, `seo-live-offer-pages` a `tmp-noop`.

Testovací baseline stejného lokálního snapshotu je 239 testů: 238 prošlo a 1 selhal (`src/lib/sortOffersForFeed.test.ts`, drift fixture vůči novému cenovému kontraktu). Audit nic neopravuje ani nespouští proti reálným službám.

## 3. Souhrnná tabulka

| Experiment | Umístění | Aktivní | Použití | Stav | Hodnota | Riziko | Doporučení |
|---|---|---:|---|---|---|---|---|
| Homepage verified-storage preview | `src/lib/homepageVerifiedStoragePreview.ts`; `HomeFeedView` | Ano | `/` bez query, reálné nabídky | **B** | Ověřené obrázky nahoře | Mění zvolené řazení bez experiment metriky | Přenést validaci obrázků do explicitního merchandising kontraktu |
| Varianty nákupního řešení | `/moznosti-reseni`; `shoppingListScenarios.ts` | Ano | CTA z nákupního toku, reálné nabídky | **A** | Užitečné rozhodovací UI | Heuristický split a fallback „Lidl + Kaufland“ | Zachovat a dokončit behaviorální testy/politiku |
| Zrnka — lokální demo hra | `/zrnka`; `BeansGameClient`; `beansGameStorage` | Ano | Více CTA z homepage/detailu/listu | **B** | Ověřený UX koncept | Falešná odměna, ruční demo úkoly | Přenést serverové části; současný demo shell nepovažovat za produkt |
| Odpojený remote hook Zrnek | `src/hooks/useBeans.ts` | Ne | 0 importů | **B** | RPC, účet, local fallback | Dvojí stavový model vůči aktivní stránce | Přenést RPC kontrakt do zvoleného toku, pak rozhodnout o souboru |
| Esterka | `HomeEsterka*`, `HledaniEsterkaTop`, detail/list copy | Ano | Veřejné stránky, reálné ceny + heuristiky | **E** | Silný prezentační koncept | Doporučení působí personalizovaně bez modelu/evaluace | Produktové rozhodnutí: teaser, nebo skutečná feature |
| Premium | `HomePremiumFeedCta`, `HledaniPremiumUpsell`, `homeCopy.ts` | Ano | Veřejné CTA vedou na `/zrnka` | **E** | Ověřené copy/cena | Chybí checkout, entitlement, subscription a právní tok | Vlastník musí rozhodnout, zda copy stáhnout, nebo postavit produkt |
| Cenová historie | `fetchOfferPriceStatsBatch.ts`; `sql/025`; `HISTORIE_CEN.md` | Ne | 0 runtime volajících, reálný DB kontrakt | **E** | Reader pro min/max/avg | Neověřený schema kontrakt, tiché prázdné fallbacky | Rozhodnout roadmapu; nyní neodstraňovat |
| Raw feed fallback | `fetchOffersVisible.ts`; `fetchOffersUserFeed.ts` | Ano | Homepage, search, seznam, export | **E** | Provozní dostupnost při prázdném view | Může obnovit blokované raw řádky | Vlastník určí politiku prázdného feedu; nejdřív integrační testy |
| Nezakotvený parser workstream | `parser/leaflet-review-app/**` | Lokálně ano | Samostatná app na portu 3001, reálná DB i localStorage | **E** | Rozsáhlý interní workflow | Není na vzdáleném `main`; hrozí ztráta/provenance drift | Nejprve vytvořit dohledatelný Git základ, bez merge/deploy |
| Tři parser extraction režimy | `app/review/page.tsx#extractMode`; OCR/Vision/Local API | Ano | Ručně volí operátor | **A** | Reálné alternativy a fallback providerů | Rozdílné limity a response kontrakty | Zachovat, dokončit route parity a jasné názvy režimů |
| Parser mock extrakce | `mock-extraction.ts`; `/api/parse-lidl-page` | Ano podmíněně | Osm syntetických řádků | **A** | Offline demo a parser verifier | Bez provider klíčů se zapne implicitně | Zachovat jako explicitní sandbox, doplnit non-production guard |
| Parser diagnostika | `/api/diagnostics`; `DiagnosticsPanel` | Ano | Dashboard poll každých 30 s, reálná DB | **A** | Provozní health snapshot | Interní data a service klient bez doložené auth hranice | Dokončit access contract a route test |
| Product-types gallery | `/product-types/gallery`; shadow route/rewrite | Ano | Přímá dev/admin URL, storage data | **A** | Užitečný asset-review nástroj | Mimo primary nav, účel je snadno zaměnitelný | Zachovat a označit interní; doplnit access/smoke test |
| Parser `/settings` | `app/settings/page.tsx`; primary nav | Ano jako route | Uživatel ji vidí v menu, žádná data | **E** | Místo pro budoucí konfiguraci | Prázdný slib „přibude později“ | Vlastník rozhodne dokončit vs odstranit z navigace |
| Parser `/audit` | `app/audit/page.tsx` | Ano jako přímá URL | Mimo menu, placeholder | **D** | Pouze popis záměru | Odkazuje na neexistující model a `/local-history` | Kandidát na odstranění; plán zachovat v dokumentaci |
| Statický parser mockup | `public/mockup.html`; `public/mockup/*.svg` | Ano jako statický soubor | `/mockup.html`, pouze mock data | **C** | Dokumentuje původní tok/UI | Veřejně dosažitelný zastaralý návrh | Archivovat jako návrhový artefakt mimo runtime |
| Root ruční skripty | `import-sample.ts`, `backfill-offers-raw.ts`, `verify-classify-import.ts` | Ručně | npm entrypointy; mock i reálná DB | **B** | Smoke/operational know-how | Write skripty bez jednotného dry-run/guard kontraktu | Přenést případy do testů a provozní runbook zachovat |
| Lokální logy a screenshoty | parser `vercel-logs.jsonl`, `dashboard-*.png`, `runtime-logs-expanded.txt` | Ne | Žádná reference | **D** | Jednorázový incidentní důkaz | 419 kB log může stárnout či obsahovat provozní metadata | Po retenční a secret kontrole odstranit z pracovního stromu |
| `_tmp.txt` | `components/review/_tmp.txt` | Ne | 4 bajty `ok`, 0 referencí | **D** | Žádná | Šum a falešný signál rozpracovanosti | Přímý kandidát na odstranění |
| Nevybraná copy varianta | `homeCopy.ts#HOME_CTR_V` | Ne | Jen deklarace | **D** | Historie A/B copy | Může být omylem považována za schválenou | Po potvrzení copy ownera odstranit; Git zachová historii |
| Starý ProductCard-first tok | `components/prehled/ProductCard`, `ProductShoppingBar`, staré price helpery | Ne | Jen render test nebo vzájemné importy | **D** | Některé UI/test scénáře | Drift proti aktivní offer-first architektuře | Po characterization testech aktivních karet odstranit balíček |
| Červnové homepage redesign pokusy | commity `71993c5`, `935a3b5`, `880fa6a`, `5b5f35e`, `8275a2d`, `80764ea` | Jen výsledek | Aktuální `main` je poslední retail varianta | **C** | Důkaz designových rozhodnutí | Cherry-pick starých override commitů vrátí kolize | Ponechat v Git historii, nevytvářet z nich novou paralelní CSS vrstvu |
| Záložní/stavové větve | `backup-before-vercel-rollback-2026-07-13`, `stav-25-6-2026`, `setrik-current` | Neověřeno | Nejsou default branch | **C** | Obnova a historický snapshot | Nejasná autorita, dlouhodobý drift | Archivovat popisem účelu; mazání až po rozhodnutí vlastníka |
| Větev `tmp-noop` | vzdálená větev | Neověřeno | Bez otevřeného PR v nalezeném seznamu | **D** | Neprokázána | Šum ve větvích | Ověřit unique commit; pak kandidát na odstranění |
| PR #10: prodloužení test nabídek | `chore/extend-test-offers-to-year-end` | Otevřený | Admin write skript nad test/demo markery | **E** | Bezpečnější práce s test daty | Cíl „do konce 2026“ časem zastará; reálný DB write | Vlastník rozhodne zavřít/přepracovat na parametrický fixture nástroj |
| PR #11: footer hotfix | `fix/footer-legal-pages` | Otevřený, nemergeable | 1 commit, starší než současné řešení | **D** | Historický kontext incidentu | Opětovné použití vrátí staré routy | Po potvrzení nahrazení zavřít |
| Draft PR #19: diagnostické endpointy | `fix/diagnostic-endpoints` | Otevřený draft | 115 commitů, přesah do UI/test env | **E** | Část diagnostiky může být použitelná | Příliš široký experimentální diff, konflikty s lokálním snapshotem | Rozhodnout po rozdělení inventáře; nemergovat jako celek |

## 4. Aktivní experimenty

### 4.1 Homepage verified-storage preview — B

`HomeFeedView` volá `buildHomepageVerifiedStoragePreview(loadedOffers)` vždy na `/` bez dotazu a výsledek použije jako skutečný feed. Funkce v `src/lib/homepageVerifiedStoragePreview.ts` vybere nejvýše šest ověřených produktových typů, odstraní stejné identity z tailu a předsadí je. Data jsou reálná; nejde o mock. Lokální vznik je doložen časem 2026-07-14 a testem `homepageVerifiedStoragePreview.test.ts`.

Experiment je uživatelsky dosažitelný a má vlastní unit test zachování nabídek, ale nemá metriku, variantu, datum ukončení ani evidenci, že uživatel zvolil merchandising místo `sortOffersForFeedMode`. Hodnotná je validace storage obrázků; konkrétní tiché přeuspořádání nemá být trvalou skrytou vrstvou. Proto B.

### 4.2 Varianty nákupního řešení — A

`src/app/moznosti-reseni/page.tsx` načítá reálné nabídky a renderuje `MoznostiReseniClient`. Ten přes `shoppingListScenarios.ts#computeCartScenarios` nabízí „dnes“, „počkat“ a split nákup. Route je aktivní a dosažitelná z nákupního toku. Výpočet má unit testy v `shoppingListScenarios.test.ts`, ale komponenta nemá přímý DOM/interaction test.

Prototyp obsahuje použitelnou odpovědnost a má smysl jej dokončit. Nedokončené jsou politika třetí varianty, vzdálenost a více obchodů; při nedostatku dat UI používá text `Lidl + Kaufland`. Ponechání bez dokončení může prezentovat hypotetický split jako vypočtený fakt. A znamená zachovat route a výpočet, nikoli schválit současné fallback copy jako finální.

### 4.3 Zrnka — B

Aktivní `/zrnka` používá `BeansGameClient`, `beansGameStorage` a lokální demo stav. `save_product` je ruční tlačítko, `share_savings`, `invite_friend` a `weekly_challenge` mají `soon: true`; odměny a „Premium zdarma“ jsou explicitně demo. Na route vedou CTA z `HomeEsterkaPreview`, `HomeEsterkaPremiumStrip`, `HledaniRedBar`, detailu, shopping listu i `/moznosti-reseni`, takže je veřejně snadno dosažitelná.

Současně existují SQL `030_user_beans_leaderboard.sql`, `031_beans_rpc_referral.sql`, `beansRpc.ts` a odpojený `useBeans.ts` s RPC `beans_on_page_visit`. Aktivní stránka remote hook neimportuje. Reálnou hodnotu mají serverové kontrakty, storage helpery a ověřený UX; demo shell s neexistujícími odměnami se nemá pouze „dokončit“ přidáváním dalších CTA. B: vybrat cílový model a přenést ověřené části. Chybí integrační test local→account migrace, idempotence odměn a entitlementu.

### 4.4 Esterka a Premium — E

Esterka je renderována přes `HomeEsterkaPreview`, `HomeEsterkaPremiumStrip`, `HledaniEsterkaTop` a další detail/list bloky. Používá skutečné ceny a stav karty, ale závěry tvoří lokální heuristiky a hardcoded copy. Má render/copy testy v `homePageRequirements.test.ts` a `premiumPaywallEsterka.test.ts`, nikoli eval dataset nebo personalizační backend.

Premium používá `HomePremiumFeedCta`, `HledaniPremiumUpsell` a rozsáhlé konstanty v `homeCopy.ts`; cenu a copy kontroluje `premiumPricingP.test.ts`. Nebyl nalezen checkout, subscription provider, webhook, entitlement ani access control. CTA vedou na demo `/zrnka`. U obou musí vlastník rozhodnout, zda jde o transparentní teaser, nebo závazek postavit produkt. Ponechání bez rozhodnutí nese vyšší reputační než technické riziko.

### 4.5 Feed raw fallback — E

`fetchOffersForHome` v `src/lib/fetchOffersVisible.ts` při prázdném `offers_visible` čte `offers_raw`. `fetchOffersForUserFeed` pak spustí `runUserFacingOfferPipeline`, ale pokud výsledek obsahuje nula řádků, větev `using_raw_fallback_for_ui` vrátí původní raw vstup. Experiment je aktivní ve homepage, search, nákupním seznamu, `/moznosti-reseni` a CSV exportu; používá reálná data a nemá integrační fallback test.

Má provozní hodnotu, ale nelze jej označit A/B bez produktového rozhodnutí: prázdný feed a publikace potenciálně blokovaných řádků jsou dvě různé politiky. E. Do rozhodnutí nic nezapínat ani nevypínat.

### 4.6 Parser režimy, mock a diagnostika — A s podmínkami

`app/review/page.tsx#extractMode` nabízí `ocr`, `vision` a `local`. OCR volá `/api/ocr-lidl-page`, Vision `/api/parse-lidl-page`, Local skládá `/api/extract` a `/api/normalize`. Všechny režimy jsou aktivní v operátorském toku; nejde o tři mrtvé prototypy. Užitečné je zachovat alternativní providery, ale dokončit kontraktní parity testy pro MIME, velikost, chybu a response shape.

`lib/lidl-parser/mock-extraction.ts` vrací osm jasně označených syntetických řádků. `verify-parser.mts` testuje jejich počet. `isMockExtractionEnabled` zapne mock explicitním `LEAFLET_PARSE_MOCK`, ale také implicitně při absenci obou provider klíčů; route vrací label `ukázková data (bez API)`. Zachovat jako sandbox, ale před považováním za hotové musí být nemožné omylem commitnout mock řádky jako reálný import.

`/api/diagnostics` čte service/admin klientem reálné počty a chyby; `DiagnosticsPanel` jej na dashboardu volá při mountu a každých 30 sekund. `test-admin-diagnostics-utils.mts` existuje, ale není registrován v `package.json` a kontroluje hlavně zdrojový kontrakt. Diagnostika má hodnotu, vyžaduje však explicitní access policy, network test a rozhodnutí o polling intervalu. Podobně `/product-types/gallery` je záměrně veden v `SHADOW_AND_ALIAS_ROUTES` jako dev/admin náhled a má E2E důkaz routy; je to interní nástroj, nikoli opuštěný mock.

## 5. Opuštěné experimenty

### 5.1 Starý ProductCard-first tok — D

`src/components/prehled/ProductCard.tsx` a CSS importuje pouze `ProductCard.render.test.ts`; `ProductShoppingBar.tsx` a `productCardToOfferRow.ts` používají jen sebe navzájem. Aktivní runtime mapuje `OfferRow` přes `mapOfferRowToProductCard` a renderuje `HomeOfferCarousel`, `HledaniOfferCards` nebo `HledaniResultsDeck`; shopping akce jdou přímo přes `OfferShoppingActions`.

Byl nahrazen offer-first tokem a odlišuje se cenovou/úsporovou logikou. Použitelné jsou characterization scénáře v render testu, ne paralelní komponentový strom. Po vytvoření parity testů aktivních karet je celý starý balíček kandidát na odstranění.

### 5.2 Nevybraná `HOME_CTR_V` — D

`src/app/homeCopy.ts#HOME_CTR_V` má pouze deklaraci a žádný import. Soubor pochází přibližně z 2026-03-30 a uchovává alternativní copy variantu vedle aktivních konstant. Nemá samostatný test ani runtime data. Historickou hodnotu zajistí Git; po potvrzení copy ownera není důvod držet nevybranou variantu v produkčním modulu.

### 5.3 Parser `/audit` — D

Route z 2026-04-11 se sama označuje jako placeholder, není v `PRIMARY_NAV_ITEMS`, nemá event store ani test. Odkazuje na neexistující `lib/audit/audit-event-model.ts` a dvakrát na neexistující `/local-history`. Přímou URL lze otevřít, takže jde o dosažitelný nefunkční návrh, nikoli dokumentaci. Smysluplný plán lze archivovat do docs; současná route je kandidát na odstranění.

### 5.4 Statický mockup a jednorázové artefakty — C/D

`public/mockup.html` a čtyři SVG z 2026-03-26 jsou statický indigo návrh s mock daty. `docs/FUNKCNI-UKOLY.md` jej výslovně uvádí jako hotový statický náhled `/mockup.html`. Má historickou/designovou hodnotu, proto C: archivovat, ne vydávat jako živou parser obrazovku.

`vercel-logs.jsonl` (419 902 B), `dashboard-root-domain.png`, `dashboard-after-deploy.png` a prázdný `runtime-logs-expanded.txt` nemají reference. Jde o jednorázové diagnostické důkazy z 2026-03-26, nikoli runtime vstupy. Po retenční kontrole a ověření, že log neobsahuje tajemství, jsou D. `components/review/_tmp.txt` obsahuje jen `ok`, má 4 bajty a nulové reference; je přímý D kandidát.

## 6. Experimenty vhodné k dokončení

1. **`/moznosti-reseni` — A.** Doplnit DOM/interaction test, rozhodovací pravidla pro split a pravdivý empty/fallback stav. Nevyžaduje zapnutí flagu ani změnu DB pro characterization.
2. **Parser extraction režimy — A.** Zachovat OCR/Vision/Local, ale sjednotit pozorovatelný kontrakt chyb, limitů a identifikace režimu.
3. **Parser mock sandbox — A.** Hodnotný offline nástroj; dokončený bude až s explicitní separací od commit toku a testem, že mock nelze zaměnit za reálnou extrakci.
4. **Parser diagnostika — A.** Dashboard ji reálně používá; doplnit access contract, přesnější test a dokumentovanou retenci zobrazených chyb.
5. **Product-types gallery — A.** Zachovat jako jasně označený interní asset nástroj a ověřit její storage/error stavy.

Homepage preview, Zrnka, odpojený `useBeans` a root ruční skripty jsou B: obsahují použitelné části, ale jejich současný celek není vhodný jednoduše „dokončit“.

## 7. Kandidáti na odstranění

Bezprostřední kandidáti po read-only potvrzení scope:

1. `parser/leaflet-review-app/components/review/_tmp.txt` — 4 bajty, bez reference a bez hodnoty.
2. `HOME_CTR_V` — až po potvrzení produktového copy ownera.
3. Starý ProductCard-first balíček — až po characterization testech aktivních karet.
4. Parser `/audit` — plán přenést do dokumentace; route nemá funkční model ani validní odkazy.
5. Lokální logy a dashboard screenshoty — až po retention/secret kontrole.
6. Vzdálená `tmp-noop` — až po ověření, že nemá unikátní commit.
7. PR #11 — po potvrzení, že současný footer/legal tok jej nahradil.

`useBeans.ts`, `fetchOfferPriceStatsBatch.ts`, parser `/settings`, raw fallback, parser app jako celek ani otevřené PR #10/#19 nejsou bezpečné kandidáty bez rozhodnutí vlastníka.

## 8. Jednorázové skripty a testovací nástroje

Root `package.json` registruje:

- `scripts/import-sample.ts` (`npm run import:sample`) — zapisuje tři demo řádky do reálného import toku; nemá dry-run;
- `scripts/backfill-offers-raw.ts` (`npm run backfill:offers-raw`) — provozní backfill se service/anon konfigurací;
- `scripts/verify-classify-import.ts` (`npm run verify:classify`) — tři in-memory případy bez DB.

První dva nejsou běžné testy, protože mohou pracovat s reálnou DB. Třetí je ručně spouštěný test a jeho případy patří do automatické testovací sady. Klasifikace B: přenést testovací případy a bezpečnostní guardy; provozní know-how uchovat v runbooku. Audit je nespouštěl.

Parser má velkou sadu registrovaných `test:*` a Playwright skriptů; ty nejsou experimentální odpad. Dva soubory, `test-admin-diagnostics-utils.mts` a `test-generation-requests-previews.mts`, nejsou v `package.json`. Nelze je automaticky označit D, protože kontrolují stále existující diagnostiku/panel. Patří do cleanup balíčku „registrovat, nebo po ručním ověření odstranit“.

## 9. Vztah experimentů k rozpracovaným funkcím

| Rozpracovaná funkce | Experimentální vrstva | Co je již reálné | Co chybí |
|---|---|---|---|
| Veřejný feed | verified-storage preview + raw fallback | nabídky, pipeline, sorting | merchandising policy a fallback integrační kontrakt |
| Nákupní plánování | `/moznosti-reseni` | list, nabídky, scénářové výpočty | multi-store politika, vzdálenost, UI test |
| Zrnka | lokální hra + odpojený remote hook | SQL/RPC části, local storage | jeden stavový model, odměny, referral a entitlement |
| Esterka | aktivní heuristické bloky | ceny a stav nabídek | model/eval/personalizace a pravdivý produktový scope |
| Premium | aktivní marketingové CTA | copy testy | subscription, platby, entitlement a právní tok |
| Cenová historie | odpojený reader | SQL/read model v repu | potvrzené schema, runtime konzument a produktové rozhodnutí |
| Parser/import | samostatný lokální workstream, více extraction režimů | rozsáhlé route/testy a reálná DB cesta | dohledatelná Git provenance, auth a integrační kontrakty |
| Systémový audit | placeholder `/audit` | existující tabulky a API logy | event model/store; současná route není implementace |

## 10. Vztah experimentů k duplicitám

- Aktivní `HledaniOfferCards`, `HledaniResultsDeck` a `HomeOfferCarousel` vznikly v redesignových větvích stejného feedu. Jsou UI duplicita, ale pouze starý `components/prehled/ProductCard` je současně opuštěný experiment.
- Zrnka mají funkční duplicitu: `BeansGameClient` implementuje local-only stav, zatímco nepoužitý `useBeans` implementuje local/remote větev. Experimentální audit doporučuje přenést serverovou část, ne slepě sloučit oba stavy.
- Raw fallback je datová duplicita (`offers_visible` vs `offers_raw`) i dočasná provozní politika. Před cleanupem je nutný vlastnický verdikt o prázdném feedu.
- Parser OCR/Vision/Local režimy a dvojice OCR rout nejsou všechny opuštěné. Režimy jsou aktivní experimenty A; duplicitní route těla vyžadují characterization testy.
- `HOME_CTR_V`, starý ProductCard-first tok a červnové CSS override pokusy jsou historická/alternativní řešení. Git historie je vhodnější archiv než produkční modul nebo nová paralelní CSS vrstva.
- Statický `/mockup.html` je demonstrační verze, zatímco App Router stránky jsou živá implementace. Nemá se používat jako druhý runtime návrh.

## 11. Větve, PR a návraty k experimentům

Homepage historie dokládá opakované návraty a reverty během jediného dne:

- [`71993c5`](https://github.com/Goshief/setrik-/commit/71993c5ba8cf372b2e63d3df6ab4439e1779c4ff) přidal polish overrides;
- [`935a3b5`](https://github.com/Goshief/setrik-/commit/935a3b5cf644f9ed3d6533e77179eece03f0a363) nahradil rozbité overrides;
- [`880fa6a`](https://github.com/Goshief/setrik-/commit/880fa6a23d85e52b979a336117da36df5205fdec) revertoval rozbitý redesign CSS;
- [`5b5f35e`](https://github.com/Goshief/setrik-/commit/5b5f35e317ccbcc707fe505c6ca2ba46a9346878) zavedl SaaS dashboard variantu;
- [`8275a2d`](https://github.com/Goshief/setrik-/commit/8275a2dc9f72bf7b9e7f38d48d7bb24f7b9e6794) skryl dočasný homepage clutter;
- [`80764ea`](https://github.com/Goshief/setrik-/commit/80764ea63be57dd148500c3b6b30cd26adc037c6) zakončil sérii retail mockup variantou.

To je důkaz experimentálního vývoje, ne důkaz, že aktuální homepage je mrtvá. Historické verze už jsou archivované v Git a nemají se kopírovat zpět do nových override souborů.

PR #10 je stále otevřený jednorázový nástroj pro test/demo nabídky do konce roku 2026; jeho časově omezený účel vyžaduje rozhodnutí vlastníka. PR #11 je starý jedno-commitový hotfix a současný lokální footer/legal tok jej překonal. Draft PR #19 má 115 commitů a mění více odpovědností; je experimentální integrační větev, nikoli bezpečný izolovaný hotfix.

Záložní/stavové větve mají historickou hodnotu, ale bez popisu nelze poznat autoritu. `tmp-noop` nemá v nalezeném seznamu otevřený PR a je jediný čistý branch-removal kandidát po kontrole unikátního commitu.

## 12. Doporučené cleanup balíčky

1. **Nulová hodnota:** `_tmp.txt`; pouze ověřit nulové reference a odstranit v samostatné budoucí změně.
2. **Incidentní artefakty:** log JSONL, prázdný runtime log a screenshoty; nejprve retention/secret kontrola, pak archivace mimo runtime nebo odstranění.
3. **Historické UI:** starý ProductCard, shopping adaptery, staré price helpery a jejich test/docs; předem characterization test aktivních offer cards.
4. **Copy experimenty:** `HOME_CTR_V` a neimplementované Premium/Esterka/notifikační sliby. D vyčistit po potvrzení; E nejprve rozhodnout s vlastníkem.
5. **Zrnka:** porovnat `BeansGameClient` s `useBeans`, zvolit local-demo nebo account produkt, přenést RPC/testy a teprve potom odstranit prohranou větev.
6. **Parser placeholdery:** `/audit`, `/settings`, `/mockup.html`; oddělit dokumentační hodnotu od App Router runtime a primary nav.
7. **Parser bezpečný sandbox:** explicitní mock identita, zákaz mock→commit omylu, route parity a access contract diagnostiky/gallery.
8. **Ruční skripty:** převést in-memory případy na automatické testy; write skriptům dát jednotný dry-run, scope a runbook.
9. **Vzdálený backlog:** samostatně rozhodnout PR #10, #11, #19 a popsat snapshot větve; nic z toho nemergovat v cleanup balíčku.
10. **Feed experimenty:** nejdřív testy preview/sortu a raw fallbacku, potom produktové rozhodnutí. Nemíchat s vizuálním cleanupem.

## 13. Jediný doporučený první krok

### Zajistit dohledatelnou Git provenance pro `parser/leaflet-review-app` — bez merge a bez deploye

První krok není mazání ani refaktor. Vytvořit read-only inventář původu parserového stromu a určit jeho vlastníka:

1. spočítat manifest souborů a jejich hashů v `parser/leaflet-review-app` bez `node_modules`, `.next`, logů, screenshotů a build artefaktů;
2. porovnat manifest s existujícími vzdálenými větvemi a otevřenými PR;
3. dohledat, zda existuje commit/branch obsahující parser app; pokud ne, založit pouze evidenční issue nebo rozhodnutí vlastníka o cílové větvi — tento audit sám nic nepushuje ani nemerguje;
4. zaznamenat, zda parser je podporovaný interní produkt, sandbox, nebo archiv;
5. teprve po tomto rozhodnutí klasifikovat jeho `/settings`, `/audit`, mockup, diagnostiku, mock extrakci a artefakty k fyzickému cleanupu.

Proč první právě toto: lokální parser obsahuje největší množství aktivního i experimentálního kódu a zároveň chybí na vzdáleném `main`. Jakékoli mazání placeholderů či artefaktů před zajištěním provenance by mohlo čistit jedinou existující kopii práce bez možnosti spolehlivého návratu. Tento krok je čistě evidenční, respektuje read-only omezení a odblokuje všechna další rozhodnutí A–E.
