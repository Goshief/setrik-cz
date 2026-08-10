# 01 — Audit rozpracovaných funkcí Šetříku

Datum auditu: 2026-07-19  
Repozitář: `Goshief/setrik-`  
Rozsah: lokální pracovní kopie `F:\kopie\setrik`, vzdálený GitHub stav a read-only kontrola `https://www.setrik.cz`  
Režim: pouze audit; nebyl změněn produkční kód, databáze, deployment ani feature flagy

## 1. Executive summary

Projekt nemá jeden spolehlivě identifikovatelný stav. Audit rozlišuje:

1. **Lokální snapshot** — obsahuje root aplikaci a samostatnou aplikaci `parser/leaflet-review-app`, ale adresář `.git` je prázdný. Lokální změny proto nelze přiřadit ke commitu ani větvi.
2. **GitHub `main`** — výchozí větev má při auditu HEAD `80764ea63be57dd148500c3b6b30cd26adc037c6` (`Fix homepage layout to match retail mockup`, 2026-06-25). GitHub obsahuje 21 větví včetně `main` a pět otevřených PR (#10, #11, #14, #15, #19).
3. **Online aplikace** — `https://www.setrik.cz` odpovídá jinému funkčnímu řezu než lokální snapshot. Online homepage obsahuje odkazy na Akce, Obchody, Kategorie, Letáky, Sezónní a Moje produkty. Online `/hledani` současně uvádí „Další fáze připojí plný feed“, zatímco lokální `src/app/hledani/page.tsx` již používá plný `HomeFeedView`.

Nejblíže dokončení jsou lokální hybridní ID kontrakt, autentizace, veřejný feed, nákupní seznam, watchlist, root admin reporty a CSV export. Největší samostatný lokální subsystém — parserový admin — **není ve vzdáleném `main`**: kontrola reprezentativních cest `parser/leaflet-review-app/app/api/commit/route.ts`, `app/api/parse-lidl-page/route.ts`, `app/parsers/page.tsx` a `app/image-generation-requests/page.tsx` skončila na GitHubu 404.

Nejvýraznější frontend-only prototypy jsou Esterka a Premium. Zrnka mají skutečnou lokální i databázovou infrastrukturu, ale aktivní stránka používá lokální demo logiku a nepoužívá připravený vzdálený hook `useBeans`. Cenová historie má SQL a reader, ale reader nemá aktivního volajícího a SQL kontrakt byl v předchozím auditu označen jako konfliktní s živým hybridním ID schématem.

### Hlavní závěr

Před dalším funkčním vývojem je nutné převést ověřené lokální změny do dohledatelné větve/PR. Bez toho nelze bezpečně rozhodovat, zda je konkrétní funkce „nenasazená“, nebo zda lokální snapshot pochází z paralelní vývojové linie.

## 2. Metodika a limity důkazu

Prověřeno bylo:

- 226 souborů v `src`, 237 souborů v `parser/leaflet-review-app`, root `scripts`, routy, komponenty, hooks, knihovny, API a SQL odkazy;
- všechny root a parser App Router `page.tsx`, `route.ts` a navigační registry;
- výskyty env přepínačů, mocků, placeholderů, fallbacků, `TODO`/`FIXME`/`WIP`/`TEMP` a komentovaných importů;
- otevřené PR, seznam větví, poslední relevantní commity a vybraná porovnání větví proti `main` přes GitHub connector;
- existence reprezentativních souborů ve vzdáleném `main`;
- veřejně čitelný obsah homepage, `/hledani`, `/admin` a `/podminky` na `www.setrik.cz`.

Limity:

- prázdný lokální `.git` znemožňuje `git status`, `git log`, blame a přiřazení lokálního snapshotu k větvi;
- není k dispozici identifikátor online buildu, proto nelze online verzi spolehlivě svázat s konkrétním SHA;
- parser nemá v repozitáři ani online aplikaci doloženou veřejnou URL;
- stav živých DB tabulek nebyl měněn ani introspektován; „reálná data“ znamenají implementovaný Supabase/PG tok, nikoli úspěšný produkční smoke test;
- infrastruktura a Cloudflare nejsou doporučovány ani řešeny; PR #14, #15 a #19 jsou uvedeny pouze jako důkaz větvení.

## 3. GitHub, větve, PR a online stav

### 3.1 Otevřené PR

| PR | Větev | Stav | Funkční význam pro tento audit | Závěr |
|---|---|---|---|---|
| #10 | `chore/extend-test-offers-to-year-end` | otevřený, 2 commity, 1 soubor | Přidává bezpečně omezený admin script `scripts/extend-test-offer-dates-to-year-end.ts`; v `main` je soubor 404 | A — hotové, ale nenasazené; před použitím znovu ověřit schéma a dry-run |
| #11 | `fix/footer-legal-pages` | otevřený, 1 commit, větev 25 commitů za `main` | Mění jen `src/components/SiteFooter.tsx` | E — původní problém již řeší novější `main` a lokální footer jinak; PR nerebasovat naslepo |
| #14 | `chore/remove-vercel-dependency` | otevřený, 40 commitů | Překrývá 38+ souborů včetně homepage, SEO, telemetry a configu | Mimo implementační prioritu; důkaz dlouhodobé alternativní linie |
| #15 | `fix/env-and-vercel-cleanup` | otevřený, 54 commitů | Překrývá #14 a mění 60+ souborů včetně homepage, analytiky a env | Mimo implementační prioritu; vysoké riziko merge konfliktů |
| #19 | `fix/diagnostic-endpoints` | draft, 115 commitů | Název slibuje diagnostiku, ale PR mění 70+ souborů napříč aplikací | Není izolovaný feature PR; neposuzovat jako bezpečný hotfix |

### 3.2 Relevantní větve bez otevřeného feature PR

- `seo-live-offer-pages`: proti `main` je **0 commitů napřed a 79 pozadu**. Neobsahuje nenasazenou práci; je historická.
- `setrik-current`: **47 commitů napřed a 316 pozadu**, stav `diverged`. Obsahuje alternativní routy `/kategorie`, `/letaky`, `/moje-produkty`, `/obchody`, `/sezonni`, jinou homepage a další shopping-list sync. Jde o starou paralelní implementaci, ne o bezpečný zdroj k přímému merge.
- `tmp-noop`: navzdory názvu je **66 commitů napřed** a mění desítky runtime souborů. Název neodpovídá rozsahu; vyžaduje rozhodnutí vlastníka.
- `backup-before-vercel-rollback-2026-07-13`, `rescue/cloudflare-stable`, `stav-25-6-2026`: podle názvu záložní/záchranné větve; bez explicitního rozhodnutí vlastníka je nelze považovat za aktivní funkce.

### 3.3 Relevantní commity na `main`

- `80764ea` — `Fix homepage layout to match retail mockup`.
- `bf4ef3f` — odstranění rozbitého homepage inline override.
- `8275a2d` — skrytí dočasného homepage obsahu.
- `5b5f35e`, `17cd78d`, `880fa6a` — redesign, obnova a revert homepage; dokazují opakované paralelní návrhy.
- `3ce1466`, `f6a69f6` — opravy chybějících footer rout; vysvětlují, proč je PR #11 zastaralý.
- `56924ae`, `6c69581` — skrytí duplicitní sekce a sjednocení homepage intent bloku.

### 3.4 Online pozorování

| URL | Pozorovaný stav 2026-07-19 | Důsledek |
|---|---|---|
| `https://www.setrik.cz/` | homepage renderuje navigaci a marketingové kategorie, ale hlavní data zůstala ve stavu „Načítání…“ v read-only fetchi | online funkčnost feedu nelze potvrdit pouze HTML odpovědí |
| `/hledani` | stránka explicitně říká, že „další fáze připojí plný feed“ | online hledání je proti lokální implementaci jen částečné |
| `/admin` | přesměruje na `/prihlaseni?next=%2Fadmin` | auth/admin guard je online aktivní |
| `/podminky` | existující obsahová stránka | footer/legal oprava je online přítomná |

## 4. Přehled kategorií A–E

| Kategorie | Počet | Funkce |
|---|---:|---|
| A — Hotová, ale nenasazená | 2 | hybridní ID kontrakt; PR #10 admin script |
| B — Téměř hotová | 8 | auth; veřejný feed; hledání; nákupní seznam; watchlist; root admin; CSV export; image candidate/review flow |
| C — Částečně rozpracovaná | 9 | root import; parser workflow; parser admin publikace; parser prompty; cenová historie; produktová identita; nákupní scénáře; SEO konsolidace; parser dashboard/data management |
| D — Pouze prototyp | 5 | Zrnka; Esterka; Premium; systémový audit timeline; notifikace/produktová analytika |
| E — Opuštěná nebo nahrazená | 5 | odpojený `useBeans`; odpojený `ProductShoppingBar`; větev `setrik-current`; větev `seo-live-offer-pages`; PR #11 |
| **Celkem klasifikovaných položek** | **29** | |

Funkce, pro které nebyl nalezen ani základ implementace, nejsou uměle klasifikovány: **spíž**, OCR účtenek a skutečný platební/subscription backend.

## 5. Souhrnná tabulka rozpracovaných funkcí

`V main` znamená vzdálený GitHub `main`, nikoli lokální snapshot. `Online` vychází jen z doloženého veřejného pozorování; jinak je uvedeno „neověřeno“.

| Funkce | Stav | Umístění | V main | Online | Co chybí | Riziko | Náročnost | Doporučení |
|---|---|---|---|---|---|---|---|---|
| Hybridní UUID/BIGINT ID kontrakt | A | `src/lib/offerId.ts`, `offerId.test.ts`, import/loadery | Ne; `main` má starý `stableOfferIdString` | Neověřeno | Dohledatelná větev, CI a PR | Nízké | Malá | Dokončit a nasadit |
| Prodloužení testovacích nabídek | A | PR #10, `scripts/extend-test-offer-dates-to-year-end.ts` | Ne | Není user UI | Rebase, schema kontrola, dry-run | Střední | Malá | Odložit za ID kontrakt; pak samostatný admin PR |
| Supabase Auth | B | `/prihlaseni`, `/auth/callback`, `AuthProvider`, `admin-guard` | Ano | Ano | E2E login/refresh/logout a jednotná session cesta | Střední | Střední | Dokončit a nasadit |
| Veřejný feed nabídek | B | `HomeFeedView`, `loadHomeOffersFeed`, `fetchOffersUserFeed` | Ano | Částečně | Stabilní `offers_visible`, odstranit neověřený raw fallback až s testy | Vysoké | Střední | Dokončit po DB kontraktu |
| Hledání a suggestions | B | `/hledani`, `/api/search/suggestions`, `SearchAutocompleteInput` | Ano, ale jiná varianta | Online placeholder/částečné | Sladit lokální plný feed s `main`, smoke test online | Střední | Malá–střední | Dokončit a nasadit |
| Nákupní seznam | B | `/muj-nakupni-seznam`, `useShoppingList`, `user_shopping_list` | Ano | Odkaz online; běh neověřen | Stabilní produktová identita, sync E2E, opravit mrtvý link | Střední | Střední | Dokončit iterativně |
| Watchlist / sledované produkty | B | `components/prehled/useWatchlist.ts`, `watchlistStorage.ts`, `user_watchlist` | Ano | Online odkaz „Oblíbené“ | E2E synchronizace a stabilní `product_key` | Střední | Střední | Dokončit společně s identitou produktu |
| Root admin reporty | B | `/admin`, `/admin/qa`, duplicate reporty, last import | Ano | Ano za loginem | E2E oprávnění; jasně oddělit od parser adminu | Střední | Malá | Dokončit a nasadit |
| CSV export nabídek | B | `/api/offers/export`, `offersCsv.ts`, dev odkaz v `HomeFeedView` | Ano, vzdálená varianta je ještě širší | Neověřeno | Access policy, integrační test, jasné UI umístění | Střední | Malá | Dokončit jako admin nástroj |
| Obrázkové kandidáty a review | B | parser `generation-request`, `image-generation-requests`, `product-types`; root render | Parser ne; root render částečně ano | Neověřeno | Auth parseru, staging smoke, schema parity | Vysoké | Střední | Dokončit po zabezpečení parseru |
| Root JSON import | C | `POST /api/import`, `runImportBatch` | Ano | Backend neověřen | Atomický commit, idempotence, jeden schema kontrakt | Vysoké | Střední–velká | Spojit s kanonickou import pipeline |
| Parser intake → OCR → review → commit | C | parser `/upload`, `/review`, `/api/intake`, `/api/extract`, `/api/commit` | Ne | Neověřeno | Auth, jeden lifecycle import ID, build/deploy gate | Kritické | Velká | Přepracovat před nasazením |
| Parser admin bezpečnost/publikace | C | celý `parser/leaflet-review-app` | Ne | Bez doložené URL | Session/admin guard všech write API | Kritické | Střední | Dokončit před jakýmkoli online nasazením |
| Správa parser promptů | C | `/parsers`, `/api/parser-prompt`, `/api/parser-prompts`, `lib/prompts/store.ts` | Ne | Ne | Auth, jeden persistence režim, odstranit nejasnost singular/plural API | Vysoké | Střední | Spojit a dokončit v parser adminu |
| Historie cen | C | `sql/025_offer_price_snapshots.sql`, `fetchOfferPriceStatsBatch.ts` | Reader ano | Neověřeno | Reader nemá call site; SQL/import FK kontrakt a UI | Vysoké | Velká | Odložit do vyřešení DB schématu |
| Stabilní produkt / katalog | C | canonical keys v `offers_raw`, parser `/products` | Ne jako entita | Ne | Produktová tabulka/ID, EAN strategie, vazby na nabídky | Vysoké | Velká | Přepracovat; nejprve discovery |
| Nákupní scénáře / optimalizátor | C | `/moznosti-reseni`, `shoppingListScenarios.ts` | Ano | Route neověřena | Reálný optimalizační model, více obchodů, test rozhodovací politiky | Střední | Střední–velká | Dokončit až po stabilních datech |
| SEO konsolidace | C | lokální metadata; vzdálený `main` má `robots.ts`, `sitemap.ts` | Ano, ale lokální snapshot je neobsahuje | Částečně | Sladit lokální a `main`; ověřit kanonické entity/routy | Střední | Střední | Přepracovat jako samostatný PR |
| Parser dashboard, dávky, produkty a karanténa | C | parser `/`, `/batches`, `/products`, `/quarantine`, API stats/dashboard | Ne | Ne | Auth, přesné schema a integrační test s DB | Vysoké | Střední–velká | Dokončit jako interní admin |
| Zrnka | D | `/zrnka`, `BeansGameClient`, `beansGameStorage`, SQL 030/031 | Ano | Odkaz online | Aktivní stránka používá local demo; odměny/paywall/referral nedokončené | Střední | Střední | Přepracovat; nepouštět jako odměnový program |
| Esterka | D | `HomeEsterka*`, `HledaniEsterkaTop`, detail/list copy | Ano | Marketingové prvky pravděpodobně ano | Backend/model/personalizace; tvrzení jsou heuristická | Vysoké | Velká | Odložit nebo jasně označit jako teaser |
| Premium | D | `HomePremiumFeedCta`, `HledaniPremiumUpsell`, `homeCopy.ts` | Ano | UI copy částečně | Subscription, platby, entitlement, právní flow | Kritické | Velká | Odložit |
| Systémový audit timeline | D | parser `/audit` | Ne | Ne | Event model, DB tabulka, existující routa `/local-history`; stránka je explicitní placeholder | Střední | Střední | Odložit; nyní skrýt z veřejného použití |
| Notifikace a produktová analytika | D | online copy „upozorní“; parser Analytics; ops KPI | Částečně | Copy ano | Notifikační backend, event model, consent | Vysoké | Velká | Odložit / upravit copy |
| Vzdálený beans hook | E | `src/hooks/useBeans.ts` | Neověřeno | Ne | Žádný import; aktivní `BeansGameClient` implementuje stav znovu lokálně | Nízké | Malá | Spojit se Zrnky nebo zahodit |
| Produktová shopping lišta | E | `ProductShoppingBar.tsx` + `productCardToOfferRow.ts` | Neověřeno | Ne | Dvojice importuje jen sama sebe; není připojena ke kartě | Nízké | Malá | Zahodit nebo zapojit po rozhodnutí UX |
| Alternativní feature sada `setrik-current` | E | větev `setrik-current` | Ne | Ne jako celek | 316 commitů za main, velká divergence | Kritické | Velká | Nepřímý merge zakázat; přenášet jen jednotlivé ověřené části |
| SEO live offer pages branch | E | větev `seo-live-offer-pages` | Neunikátní | Ne | 0 commitů napřed, 79 pozadu | Nízké | Malá | Archivovat |
| Footer fix PR #11 | E | PR #11, `SiteFooter.tsx` | Novější řešení ano | Ano | PR je 25 commitů pozadu a problém řeší novější commity | Nízké | Malá | Zavřít po ručním potvrzení vlastníkem |

## 6. Detailní zjištění a důkazy

### 6.1 A — Hotová, ale nenasazená

#### A1. Hybridní ID kontrakt

- **Účel:** staticky a runtime oddělit UUID `imports.id` od BIGINT ID nabídky a karantény.
- **Lokální důkaz:** `src/lib/offerId.ts` exportuje `ImportId`, `OfferId`, `QuarantineOfferId`, `parseImportId`, `parseOfferId`, `parseQuarantineOfferId`; `src/lib/offerId.test.ts` obsahuje runtime i `@ts-expect-error` testy.
- **Main důkaz:** vzdálený `main/src/lib/offerId.ts` obsahuje pouze tolerantní `stableOfferIdString` a převádí libovolnou hodnotu přes `String(id)`.
- **Co funguje:** cílené testy z předchozí implementační kontroly 21/21, root i parser `tsc --noEmit` prošly.
- **Data/mock:** bez dat a mocků; čistý kontrakt.
- **Závislosti:** importní a offer loadery; bez DB změny.
- **Backend/admin:** pouze typování existujících hranic; admin změnu nevyžaduje.
- **Bezpečnost dokončení:** vysoká, pokud se přenese jako izolovaný PR a znovu proběhne celý test gate.

#### A2. Script pro prodloužení testovacích nabídek

- **Důkaz:** PR #10 mění pouze `scripts/extend-test-offer-dates-to-year-end.ts`, 190 řádků; `main` soubor neobsahuje.
- **Co funguje:** PR popisuje dry-run jako default a explicitní `--apply`; omezuje výběr na test/demo/sample markery.
- **Co chybí:** rebase na současný `main`, kontrola aktuálních sloupců a potvrzený dry-run.
- **Data/mock:** pracuje s reálnou DB, ale pouze nad testovacími markery.
- **DB/backend/admin:** migraci nevyžaduje; vyžaduje service role a operátorský postup.
- **Testy:** v PR není doložen automatický test skriptu.
- **Bezpečnost dokončení:** střední; samotný script je destruktivní až s `--apply`.

### 6.2 B — Téměř hotové

#### B1. Auth a admin guard

- `src/app/prihlaseni/PrihlaseniClient.tsx`, `src/app/auth/callback/route.ts`, `src/components/AuthProvider.tsx`, `src/lib/admin-guard.ts` používají reálný Supabase Auth.
- Vzdálený `main` obsahuje stejnou základní cestu; online `/admin` korektně přesměroval na login.
- Testy: `AuthProvider.test.ts`, helper testy auth redirectu; chybí browser E2E login → callback → refresh → admin role → logout.
- DB změna není nutná, ale závisí na `admin_users` a RLS. Dokončení je bezpečné po E2E testu.

#### B2. Veřejný feed nabídek

- Aktivní lokální tok: `src/app/page.tsx`/`hledani/page.tsx` → `HomeFeedView` → `loadHomeOffersFeed` → `fetchOffersForUserFeed` → `fetchOffersForHome`.
- Používá reálné `offers_visible`, s fallbackem do `offers_raw`; mock data v tomto toku nejsou.
- Testy pokrývají mapování, dedupe, filtry, ceny a render karet; celý root suite má jeden známý nesouvisející fail v `sortOffersForFeed.test.ts`.
- Chybí reprodukovatelný view kontrakt a online smoke. Raw fallback může obejít publikační pravidla, proto jej nelze bez testů odstranit ani považovat za finální.

#### B3. Hledání

- Lokálně je `/hledani` plný server/client feed s query, filtry, detailem a `/api/search/suggestions`.
- Online `/hledani` je stále rozcestník s textem, že plný feed přijde v další fázi.
- Reálná data: ano lokálně; suggestions dotazují DB. Mock: pouze testy.
- Chybí čisté přenesení lokální varianty na aktuální `main`, online smoke a rozhodnutí, která ze dvou UI variant je cílová.

#### B4. Nákupní seznam

- `src/hooks/useShoppingList.ts` implementuje localStorage i Supabase `user_shopping_list`; UI existuje v `/muj-nakupni-seznam` a homepage panelu.
- Testy: `useShoppingList.test.ts`, `useShoppingListSupabase.test.ts`, route/scenario/storage testy.
- Nedokončené části: identita je navázaná na nabídku/odvozený klíč, synchronizace má optimistické fallbacky a `ShoppingListClient.tsx` odkazuje na neexistující `/jak-pocitame-usporu`.
- DB migrace pro dokončení základního UX není nutná; pro stabilní produktovou identitu ano.

#### B5. Watchlist

- `components/prehled/useWatchlist.ts` používá `watchlistStorage.ts`, browser Supabase a `user_watchlist`; po úspěšném zápisu volá `beans_on_watchlist_add` přes `beansRpc.ts`.
- Reálná i lokální data; bez mocku v produkční cestě.
- Chybí E2E synchronizace a stabilní produktový FK místo odvozeného `product_key`.

#### B6. Root admin reporty

- `/admin`, `/admin/qa`, `/admin/last-import`, duplicate reporty jsou reálné read-only DB pohledy chráněné `requireAdminPage`.
- Online admin guard je aktivní. CRUD produktů zde není implementován a nemá být zaměňován s parser adminem.
- Nízkorizikové dokončení: E2E unauthorized/authorized testy a jasný seznam dostupných reportů.

#### B7. CSV export

- `/api/offers/export` používá `offersToCsv`; `HomeFeedView` vytváří `exportCsvHref`, ale odkaz je v bloku vývojových/admin nástrojů.
- Vzdálený `main` má ještě rozšířenější streamovací variantu s audit eventy.
- Backend existuje, UI pro běžného uživatele není produktově rozhodnuto. Chybí access policy a integrační test hlaviček/escaping/limitů.

#### B8. Image candidate/review workflow

- Parser obsahuje migration set `product_type_generation_requests_*`, API `/api/generation-request`, stránku `/image-generation-requests` a review komponenty; root mapování respektuje approved/suggested/candidate klíče.
- Testy: OFF service/pipeline, generation lifecycle, panel view, persistence a root image render testy.
- Parserové soubory nejsou v `main`. Chybí autentizace, staging smoke a ověření migrací proti živému schématu.

### 6.3 C — Částečně rozpracované

#### C1. Dva importní toky

- Root: `POST /api/import` → `runImportBatch` zapisuje hlavičku a poté řádky postupně.
- Parser: `/api/intake` vytváří import/intake artefakt; `/api/commit` vytváří další import a používá PG transakci nebo vývojový Supabase fallback.
- Sdílené mapování raw řádku bylo částečně sjednoceno přes `buildOffersRawInsertRow` a má parity test.
- Chybí jeden lifecycle ID, idempotency key a atomický kanonický tok. Pravděpodobně bude potřeba DB změna, ale ne před schema manifestem.

#### C2. Parser OCR/review/commit

- UI a backend existují: `/upload`, `/review`, OCR/vision endpointy, manuální CSV/JSON import, quarantine a commit.
- Provider flagy: `EXTRACTION_PROVIDER`, `OPENAI_API_KEY`, `GEMINI_API_KEY`, `OLLAMA_BASE_URL`, `OLLAMA_MODEL`.
- Mock flag: `LEAFLET_PARSE_MOCK`; bez API klíčů může `isMockExtractionEnabled` vrátit ukázková data.
- Co funguje: parser verifier, map-offers, commit fallback policy a řada skriptových testů.
- Co chybí: auth, reprodukovatelný build, lifecycle importu a produkční integrační test. Dokončení je velké a před veřejným nasazením není bezpečné.

#### C3. Parser admin publikace a bezpečnost

- Parser má 14 UI rout a 17 API rout, ale reprezentativní write routy nejsou ve vzdáleném `main` a nepoužívají root `admin-guard`.
- `getSupabaseAdmin`, PG pool a service role jsou reálné backendy.
- Chybí jednotný login/session/admin guard a unauthorized testy. DB změna nemusí být nutná; backend a administrace ano.

#### C4. Parser prompty

- `/parsers` poskytuje editor a testovací formulář; `/api/parser-prompt`, `/api/parser-prompts` a `lib/prompts/store.ts` řeší načítání/ukládání.
- Persistence se přepíná pomocí `LEAFLET_PROMPTS_USE_FILE`, `LEAFLET_PROMPTS_ALLOW_FILE_FALLBACK`, `LEAFLET_PROMPTS_PATH`; produkce souborový fallback zakazuje.
- Reálná DB migrace `20260330120000_leaflet_parser_prompts.sql` existuje, stejně jako persistence testy.
- Chybí auth a sjednocení singular/plural API odpovědnosti.

#### C5. Historie cen

- `sql/025_offer_price_snapshots.sql` zakládá snapshots a trigger; `fetchOfferPriceStatsBatch.ts` umí agregaci.
- Statický import graph nenašel žádného volajícího `fetchOfferPriceStatsBatch`, takže backend není napojen na UI.
- Předchozí schema audit doložil konflikt `import_id` s živým UUID kontraktem. SQL se nesmí spouštět bez opravy a live introspekce.

#### C6. Stabilní produktová identita

- Existují `normalized_name_canonical`, `product_family_key`, `comparable_group_key`, dedupe a parser `/products`.
- Neexistuje centrální produktová tabulka, stabilní produktové ID ani EAN vazba v aktivním offer kontraktu.
- Závisí na ní historie cen, watchlist, obrázky a dedupe. Jde o velký návrh s DB i admin dopadem; nejprve je bezpečný pouze read-only quality report současných klíčů.

#### C7. Nákupní scénáře

- `/moznosti-reseni` načítá reálné nabídky a `MoznostiReseniClient` počítá varianty; `shoppingListScenarios.ts` má testy.
- Není to globální optimalizátor tras/nákupu; používá heuristiky a fallback texty typu „Lidl + Kaufland“.
- Chybí stabilní vstupy, více obchodů, vzdálenost a test rozhodovací politiky. DB změna není nutná pro další prototyp, ale je nutná pro plný produkt.

#### C8. SEO konsolidace

- Vzdálený `main` obsahuje `src/app/robots.ts` a `src/app/sitemap.ts` s defaultem `https://www.setrik.cz`; lokální snapshot oba soubory postrádá.
- Lokálně existují metadata, canonical URL pro search a detailové redirecty; centrální entity pro produktové landingy chybí.
- Větev `seo-live-offer-pages` nemá žádné unikátní commity. Cílem musí být konsolidace `main`, ne obnova této větve.

#### C9. Parser dashboard/data management

- `/`, `/batches`, `/products`, `/quarantine`, `/history` a stats/dashboard API čtou reálnou DB a mají localStorage fallback obrazovky.
- Primární navigace je definovaná v `lib/nav/primary-nav.ts`; `/audit` a `/product-types/gallery` jsou mimo ni.
- Chybí auth, společný schema kontrakt a DB integrační test. Parser lint měl v předchozím auditu rozsáhlý baseline dluh, i když cílené změněné soubory byly čisté.

### 6.4 D — Prototypy

#### D1. Zrnka

- Aktivní `/zrnka` renderuje `BeansGameClient`, který používá `beansGameStorage` a ruční demo úkol „Ulož produkt“.
- Úkoly sdílení, referral a týdenní výzva mají `soon: true`; odměny jsou zamčené textové položky.
- SQL `030_user_beans_leaderboard.sql` a `031_beans_rpc_referral.sql` existují, watchlist RPC award je aktivní, ale stránka nepoužívá připravený vzdálený hook.
- Smysl má přenést serverové části, ale celý současný UX není připraven jako odměnový program.

#### D2. Esterka

- Aktivní komponenty: `HomeEsterkaPreview`, `HomeEsterkaPremiumStrip`, `HledaniEsterkaTop` a texty/detail helpery.
- Doporučení vznikají z lokálních heuristik (`bestPayableOfferKc`, stav karty, hardcoded copy), nikoli z modelu nebo personalizovaného backendu.
- Má render/copy testy, ale nemá eval dataset ani backend. Ponechat jako jasně označený teaser nebo odložit.

#### D3. Premium

- UI a cenový text existují v `HomePremiumFeedCta`, `HledaniPremiumUpsell`, `homeCopy.ts`; testy kontrolují cenu/copy.
- Nenalezen subscription provider, checkout, webhook, entitlement ani access control.
- Vyžaduje nový backend a pravděpodobně DB i administraci. Není bezpečné dokončovat před produktovým a právním rozhodnutím.

#### D4. Systémový audit timeline

- Parser `/audit` se sám označuje jako placeholder, odkazuje na neexistující `lib/audit/audit-event-model.ts` a dvakrát na neexistující `/local-history`.
- Route není v `PRIMARY_NAV_ITEMS`.
- Neexistuje centrální event tabulka. Stránku nelze označit za funkční; vhodné je ji odložit a nepropagovat.

#### D5. Notifikace a produktová analytika

- Online `/hledani` slibuje upozornění na výhodnou nabídku, ale nebyl nalezen notification scheduler, push/email provider ani preference model.
- Parser používá Vercel Analytics/Speed Insights a dashboard skládá provozní KPI z DB; nejde o produktový event model.
- Chybí backend, consent a administrace. Copy nesmí vytvářet dojem hotové notifikační služby.

### 6.5 E — Opuštěné nebo nahrazené

#### E1. `useBeans`

- `src/hooks/useBeans.ts` implementuje vzdálený `beans_on_page_visit`, načtení `user_beans` a fallback do localStorage.
- Celorepozitářové hledání našlo pouze jeho vlastní deklaraci; `BeansGameClient` jej neimportuje a implementuje lokální stav znovu.
- Použitelné části lze přenést do Zrnek, ale soubor dnes není aktivní feature.

#### E2. `ProductShoppingBar`

- `src/components/shopping/ProductShoppingBar.tsx` importuje `productCardDataToOfferRow`; mimo tuto dvojici nebylo nalezeno použití.
- Jde o hotový adaptér a UI wrapper bez napojení do produktové karty. Před zapojením je nutné rozhodnout, zda kanonická akce zůstává `OfferShoppingActions` přímo.

#### E3. `setrik-current`

- Alternativní marketingové routy a shopping sync jsou ve větvi 316 commitů za `main` a 47 napřed.
- Některé koncepty jsou online viditelné, ale větev jako celek není bezpečná k merge. Přenášet pouze jednotlivé funkce s novými testy.

#### E4. `seo-live-offer-pages`

- GitHub compare: `ahead_by: 0`, `behind_by: 79`. Není v ní žádná unikátní nenasazená funkce.
- Archivovat; neobnovovat jako základ SEO práce.

#### E5. PR #11

- PR mění jediný footer soubor, ale je 25 commitů za `main`.
- `main` i online aplikace již mají funkční footer/legal řešení (`/podminky` online odpovídá).
- Po potvrzení vlastníkem zavřít jako nahrazený.

## 7. Routy a ovládací prvky mimo hotový tok

| Položka | Důkaz | Stav |
|---|---|---|
| `/prehled` | `src/app/prehled/page.tsx` pouze redirectuje na `/hledani` | záměrný alias, ne samostatná funkce |
| `/nabidka/[id]` | načte nabídku a redirectuje do search draweru | legacy kompatibilita |
| `/nabidky/[slug]` | redirect do `/hledani?nabidka=...` | alias; samostatná detail page není aktivní |
| `/nabidkova-karta` → `/mapa` → `/muj-nakupni-seznam` | `next.config.ts`, `mapa/page.tsx`, vlastní page redirect | historický redirect řetězec; funguje, ale je koncepčně zbytečně složitý |
| `/jak-pocitame-usporu` | odkaz v `ShoppingListClient.tsx:508`, route nebyla nalezena | mrtvé CTA, malá oprava |
| parser `/audit` | mimo primary nav, placeholder, rozbité `/local-history` odkazy | nedokončená route |
| parser `/product-types/gallery` | explicitně uvedena v `SHADOW_AND_ALIAS_ROUTES` jako dev/admin náhled | záměrně mimo navigaci |
| parser `/api/parser-test` | validuje JSON, ale nemá samostatnou veřejnou navigaci; používá jej parser editor | diagnostický backend, ne user feature |

Zakomentované aktivní importy ani velké zakomentované implementační bloky nebyly nalezeny. Hlavní rozpracovanost je vyjádřena runtime fallbacky, placeholder copy, odpojenými soubory a větvemi, nikoli komentovaným kódem.

## 8. Feature flagy a env přepínače

| Flag/env | Funkce | Default/chování | Auditní závěr |
|---|---|---|---|
| `NEXT_PUBLIC_OFFERS_PIPELINE_MODE` | publikace nabídek | `legacy`/`strict` v `src/domain/offers/env.ts` | skutečný feature policy flag; musí mít deployment dokumentaci |
| `LEAFLET_PARSE_MOCK` | parser mock extrakce | mock lze zapnout explicitně; bez provider klíčů může být mock fallback | D prototypový režim; odpověď model label přiznává mock |
| `EXTRACTION_PROVIDER` | OpenAI/Gemini volba | vybírá dostupný provider | aktivní konfigurační přepínač, ne opuštěná feature |
| `ALLOW_NON_TRANSACTIONAL_FALLBACK` | parser commit | povolen pouze dle policy a prostředí | rizikový dev fallback; produkce jej má blokovat |
| `LEAFLET_PROMPTS_USE_FILE` | prompt persistence | lokální soubor | pouze lokální vývoj |
| `LEAFLET_PROMPTS_ALLOW_FILE_FALLBACK` | prompt fallback | v produkci/Vercelu false | správně omezený dev fallback |
| `DASHBOARD_DEBUG_METRICS` | parser diagnostika | verbose logy | diagnostický flag, ne uživatelská funkce |
| `E2E_ORION_ALLOW_WRITE` | manuální E2E import | bez `1` nezapisuje | bezpečnostní pojistka jednorázového testu |
| `IMPORT_SECRET` | root import API | volitelný secret | pokud chybí v produkci, policy je nejasná; auditovat před použitím |

## 9. Funkce vhodné k okamžitému dokončení

1. **Hybridní ID kontrakt** — implementace a testy jsou lokálně hotové, nevyžaduje DB změnu a blokuje bezpečnou práci s importy/historií.
2. **Mrtvý odkaz `/jak-pocitame-usporu`** — buď dodat existující obsahovou route, nebo CTA přesměrovat na doloženou stránku; samostatný malý UI PR.
3. **Root admin auth E2E** — online guard již funguje; doplnění testu je izolované a bez migrace.
4. **CSV export jako admin nástroj** — route i serializer existují; doplnit access policy a integrační test.
5. **Konsolidace lokálního plného hledání s `main`** — vysoký viditelný přínos, ale až po vytvoření dohledatelné větve a rozhodnutí o cílovém UI.

Parser, cenovou historii, Premium, Esterku ani Master Product nelze označit za okamžité nízkorizikové dokončení.

## 10. Doporučené pořadí nasazení

1. Hybridní ID kontrakt jako izolovaný PR.
2. Zelený test gate a vyřešení jediného selhávajícího savings sort testu jako samostatná změna.
3. Auth/admin E2E a oprava mrtvého CTA.
4. Plné `/hledani` — přenést jen doloženou lokální implementaci na aktuální `main`.
5. CSV export s jasnou rolí a autorizací.
6. Nákupní seznam/watchlist sync E2E bez změny produktového modelu.
7. Zabezpečení parser adminu.
8. Teprve poté sjednocení import pipeline a image workflow.
9. Cenová historie a produktová identita až po schema manifestu a měření canonical keys.
10. Zrnka/Esterka/Premium až po explicitním produktovém rozhodnutí.

## 11. Závislosti mezi funkcemi

```text
Hybridní ID kontrakt
  ├─ import pipeline
  ├─ karanténa
  └─ cenová historie

Auth + admin role
  ├─ root admin E2E
  └─ zabezpečení parser adminu
       ├─ parser prompty
       ├─ OCR/review/commit
       └─ image candidate/review

Stabilní veřejný offer/view kontrakt
  ├─ plný feed a hledání
  ├─ CSV export
  ├─ nákupní scénáře
  └─ SEO landingy

Stabilní produktová identita
  ├─ watchlist
  ├─ dlouhodobá historie cen
  ├─ obrázky
  └─ budoucí Esterka/notifikace
```

## 12. Rizika

1. **Nedohledatelný lokální stav:** bez `.git` nelze bezpečně vytvořit diff proti `main` ani dokázat, co je skutečně nové.
2. **Online/main/local drift:** online hledání, vzdálené SEO a lokální feed jsou tři různé řezy produktu.
3. **Parser mimo main:** rozsáhlý write-capable admin existuje jen lokálně a bez společného auth guardu.
4. **Dvojí import:** root a parser mohou vytvářet rozdílné import lifecycle a partial data.
5. **DB kontrakt:** cenová historie a starší SQL nesmí být spuštěny bez ověření hybridních ID.
6. **Marketing před backendem:** Premium, Esterka a notifikační copy mohou slibovat neexistující funkce.
7. **Feature branches s velkou divergencí:** `setrik-current`, `tmp-noop` a PR #14/#15/#19 nelze bezpečně mergovat jako celek.
8. **Mock fallback parseru:** bez provider klíčů může UI vypadat funkčně nad ukázkovými daty.
9. **Chybějící stabilní produkt:** současné identity jsou heuristické a mohou rozdělit nebo spojit nesprávné produkty.
10. **Test/build gate:** root suite má známý sorting fail; předchozí build nebyl reprodukovatelně zelený.

## 13. Jediný doporučený první implementační úkol

### Přenést lokální hybridní ID kontrakt do čisté větve z aktuálního `main` a otevřít izolovaný PR

Rozsah má být omezen na:

- `src/lib/offerId.ts` a `src/lib/offerId.test.ts`;
- nezbytné typové adaptéry aktivních import/offer hranic;
- parity fixture s platným UUID;
- root a parser typecheck, cílené testy a celý root suite s explicitně odděleným známým sorting baseline failem.

Proč první:

- lokální implementace je podle testů hotová;
- vzdálený `main` ji prokazatelně nemá;
- nevyžaduje migraci DB ani nový backend;
- brání záměně UUID a BIGINT a je předpokladem importu i cenové historie;
- lze ji reviewovat a případně revertovat nezávisle na homepage, parseru a deploymentu.

Úkol nesmí zahrnout opravu SQL, merge parseru, změnu deploymentu ani další feature vývoj.
