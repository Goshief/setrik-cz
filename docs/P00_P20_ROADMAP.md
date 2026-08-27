# Šetřík — závazná roadmapa P00–P20

Aktualizováno: 2026-08-26

Tento dokument je zdroj pravdy pro pořadí práce. Bod je **DONE** pouze tehdy, když má implementaci, cílené testy, zelené celé CI, produkční deploy a produkční smoke odpovídající danému bodu. Částečně existující UI nebo databázová tabulka nejsou DONE.

## Stav

| Bod | Oblast | Cíl / akceptační kritérium | Povinný test | Stav |
|---|---|---|---|---|
| P00 | Provozní základ a důvěryhodnost | DB feed funguje; kritické routy bez 5xx; žádné neověřené KPI; obrázkový fallback; bezpečný veřejný build | lint, celá testovací sada, typecheck, Next build, Cloudflare build, deploy, produkční route/DB/image smoke | DONE |
| P01 | Poloha, pobočky a geografické omezení | město/PSČ/GPS, radius 1/3/5/10/20 km, max. 1/2/3 obchody; ověřené pobočky; radius vytváří `allowedStoreIds`; plán respektuje povolené řetězce | Haversine/radius, manuální oblast, RLS anon read/no public write, integrace poloha → pobočky → allowedStoreIds → plán, produkční REST smoke | DONE |
| P02 | Navigace a veřejná taxonomie | stabilních 16 hlavních kategorií; podkategorie; viditelné Kategorie/Akce/Obchody/Poloha/Košík; žádné raw kategorie jako veřejný kontrakt | slug/mapping, navigační kontrakt, deep-linky, mobilní/desktop smoke | DONE |
| P03 | Řetězce a pobočkové stránky | stránka každého řetězce a pobočky; nabídky, adresa, vzdálenost, oblast a preference uživatele | retailer/branch routing, prázdný stav, RLS/API, produkční deep-link smoke | DONE |
| P04 | Chytrý košík a globální optimizer | varianty 1/2/3 obchody; maximalizace pokrytí; minimum ceny; vzdálenost a počet zastávek; transparentní důvod volby | přesná/comparable shoda, subset optimizer, nedostupná položka, radius, stabilní deterministický výsledek, E2E plán | DONE |
| P05 | Alternativy a produktové párování | přesná shoda oddělená od substituce; povolit/zakázat jinou značku a balení; žádné falešné ekvivalence | collision fixtures, exact/comparable/substitute režimy, manuální override audit | DONE |
| P06 | Chytrý produkt | kanonický detail produktu napříč obchody; běžná/akční/loyalty/jednotková cena; okolní pobočky a alternativy | product identity, cenová parita karty/detailu, SEO/deep-link, empty/error stavy | DONE |
| P07 | Historie ceny a Kup/Počkej | archiv pozorování; minimum/medián/typická akce; vysvětlitelné Kup/Počkej/Do zásoby bez vymyšlených tvrzení | snapshot idempotence, historické agregace, minimum dat, confidence a fallback | PARTIAL |
| P08 | Letáky a provenance | seznam dokumentů, retailer, platnost, oblast a zdroj; veřejně jen právně dovolený obsah; nabídka má auditovatelný původ | duplicita PDF/hash, platnost, source URL, oprávnění k publikaci, route smoke | PARTIAL |
| P09 | Oblíbené, watchlist a cenové alerty | hlídat produkt/značku/kategorii/cílovou cenu; local + účet sync; deduplikace | RLS ownership, offline/online merge, alert threshold, opakované doručení | PARTIAL |
| P10 | Účet a preference domácnosti | bezpečné přihlášení; poloha, obchody, loyalty, značky, substituce a domácnost v uživatelském profilu | auth callback/session, RLS izolace, export/smazání, mobilní flow | PARTIAL |
| P11 | Historie nákupů a skutečných úspor | úspora z doložené reference; nákup/měsíc/rok; bez marketingových odhadů vydávaných za skutečnost | výpočet reference, záporné/nulové úspory, agregace, audit zdroje | PARTIAL |
| P12 | Účtenky a OCR | nahrání/foto; retailer/datum/položky/ceny; review nejistých řádků; vazba na produkt a skutečnou cenu | OCR fixtures, confidence/quarantine, duplicitní účtenka, RLS, storage security | TODO |
| P13 | Zrnka a gamifikace | vlastní transparentní odměny navázané na prokazatelné akce a úspory | idempotence událostí, anti-abuse, synchronizace účtu, audit podmínek | PARTIAL |
| P14 | Sdílení, rodinný seznam a export | sdílený seznam s rolemi; živé odškrtávání; bezpečný link; CSV/PDF/export | oprávnění owner/editor/viewer, expirovaný link, konflikt změn, offline stav | PARTIAL |
| P15 | PWA a mobilní nákupní režim | instalace, offline seznam, kamera, geolokace, push a ovládání u regálu | manifest/service worker, offline reload, permission denial, zařízení viewporty | TODO |
| P16 | SEO a distribuční vrstva | indexovatelné kategorie/produkty/řetězce; sitemap/robots/structured data; admin noindex | canonical, metadata, sitemap coverage, structured-data validation, noindex | PARTIAL |
| P17 | Analytika, consent a experimenty | jednotná event taxonomie; funnel hledání → seznam → plán → nákup; privacy/consent | event schema, consent gate, žádné PII v eventech, dashboard reconciliation | PARTIAL |
| P18 | Monetizace a transparentnost | premium/affiliate/sponzorované pozice bez skrytého pořadí; měřitelná hodnota | entitlement, platba/webhook, označení reklamy, organický ranking isolation | PARTIAL |
| P19 | Admin/data cockpit a bezpečnost | import, QA, matching, obrázky, pobočky, anomálie, audit; auth na všech write API; RLS klasifikace tabulek | 401/403, admin role, RLS matrix, audit log, rollback/override, security advisor | PARTIAL |
| P20 | Datový engine a expanze PL/CEE | canonical product graph, retailer konektory, škálovatelná QA, lokalizace CZ/PL a měřené unit economics | vícejazyčné normalizace, retailer contract tests, load/cost/accuracy KPI, PL pilot smoke | TODO |

## Pevné pořadí

P00 → P01 → P02 → P03 → P04 → P05 → P06 → P07 → P08 → P09 → P10 → P11 → P12 → P13 → P14 → P15 → P16 → P17 → P18 → P19 → P20.

Výjimka je povolena pouze pro bezpečnostní incident nebo produkční regresi; ta se řeší okamžitě a po opravě se pokračuje v původním bodu.

## Evidence dokončení P01

- optimizer vybírá povolené obchody a respektuje `maxStores`;
- klient plánu načítá veřejné aktivní `store_branches`;
- GPS používá Haversine radius, město/PSČ ověřenou oblast;
- v produkci jsou čtyři ověřené pobočky ve Vyškově pro Lidl, Kaufland a Albert;
- veřejné čtení je chráněno RLS policy pouze pro aktivní pobočky, veřejné zápisy jsou odebrané;
- integrační test prochází cestu radius → `allowedStoreIds` → plán;
- CI #57: lint, testy, typecheck, Next build, Cloudflare build, deploy a produkční smoke = SUCCESS.

## Evidence dokončení P02

- veřejná taxonomie má přesně 16 stabilních hlavních kategorií a podkategorie; alkohol zůstává pod Nápoji, ne jako 17. kategorie;
- při mapování má explicitní zdrojová kategorie přednost před vedlejšími slovy v názvu produktu, takže jedna nabídka nekoliduje mezi veřejnými kategoriemi;
- globální navigace obsahuje Kategorie, Akce, Obchody, Polohu, Nákupní seznam a vyhledávání; úzký viewport zachovává ovladatelné položky horizontálním overflow a vyhledávání přes celý řádek;
- produkční smoke kontroluje navigační markery s desktop i mobile user-agentem a deep-link podkategorie alkoholu;
- CI #68: lint, celá testovací sada, typecheck, Next build, Cloudflare build, deploy a produkční smoke = SUCCESS.

## Evidence dokončení P03

- `/obchody` vede na veřejné stránky řetězců a zachovává deep-link na jejich aktivní nabídky;
- stránka řetězce čte aktivní `store_branches`, vypisuje adresy, prázdný stav, aktuální nabídky a odkazy na pobočky;
- detail pobočky zobrazuje adresu, oblast a vzdálenost od uložené GPS polohy a odkaz na změnu nákupní oblasti;
- produkční data obsahují čtyři aktivní ověřené pobočky ve Vyškově pro Lidl, Kaufland a Albert;
- release smoke odvozuje skutečné ID aktivní Lidl pobočky z veřejného RLS/API čtení a ověřuje její produkční deep-link;
- CI #68: retailer route, branch route, RLS/API, lint, testy, typecheck, build, deploy a produkční smoke = SUCCESS.

## Evidence dokončení P04

- optimizer vytváří porovnatelné varianty pro maximálně 1, 2 a 3 obchody a respektuje uživatelský limit;
- pořadí variant maximalizuje pokrytí položek, poté minimalizuje cenu, počet zastávek a vzdálenost, se stabilním deterministickým výsledkem;
- plán rozlišuje přesnou a srovnatelnou shodu, zachovává nedostupné položky a vysvětluje doporučenou variantu i možnou úsporu;
- klient načítá vzdálenosti nejbližších povolených poboček a výběr varianty zapisuje do sdílených preferencí polohy;
- produkční stránka `/plan-nakupu` má trvalý kontrakt pro porovnání podle počtu obchodů i při prázdném anonymním košíku;
- CI používá concurrency gate, takže starší workflow už nemůže přepsat novější produkční deploy;
- CI #87: lint, celá testovací sada, typecheck, Next build, Cloudflare build, deploy a produkční P00–P04 smoke = SUCCESS.


## Evidence dokončení P05

- každá produktová položka má vlastní režim `exact / comparable / substitute` a samostatné bezpečné volby jiné značky a balení;
- výchozí stav nikdy nepovolí jinou značku ani jiné balení a neplatné localStorage hodnoty se normalizují do bezpečného režimu;
- pravidlo se ukládá lokálně, synchronizuje do `user_shopping_list` pod vlastnickým RLS a optimizer ho používá přímo pro danou položku;
- každá skutečná změna pravidla vytváří triggerem auditní záznam; přihlášený uživatel může číst jen vlastní audit a anonymní role nemá přístup;
- rollbacknutý DB smoke ověřil právě jeden auditní záznam bez zanechání testovacích dat;
- CI #98: lint, 588 testů, typecheck, Next build, Cloudflare build, deploy a produkční P00–P05 smoke = SUCCESS.


## Evidence dokončení P06

- `/produkt/[slug]` je samostatný kanonický produktový detail; už nepřesměrovává na jedinou nabídku.
- porovnání zahrnuje pouze stejnou produktovou identitu a fyzicky srovnatelné balení; používá jednotný cenový resolver pro akční, běžnou, klubovou a jednotkovou cenu.
- bezpečné alternativy jsou vybírány přes explicitní P05 substituční klasifikaci a jsou viditelně označené jako podobný, nikoli totožný produkt.
- okolní pobočky respektují uložené GPS souřadnice a radius; bez přesné polohy nebo bez pobočky mají pravdivý prázdný stav.
- produktový slug vynechává retailer, canonical metadata a deep-link z konkrétní nabídky jsou testované.
- unit/render testy pokrývají identitu, balení, cenovou paritu, alternativy a prázdné stavy; CI #105 prošlo lintem, 593 testy, typecheckem, Next/Cloudflare buildem, deployem a dynamickým produkčním smoke testem.
