# Task 005G22A — Přehled všech aktivních nabídek

Datum ověření: 27. 7. 2026  
Checkout: `F:\kopie\setrik`  
Runtime: `http://localhost:3000`

## Výsledek

Kanonická route `/akce` nyní bez povinného dotazu zobrazuje všechny nabídky,
které projdou stávajícím veřejným pipeline. V ověřeném runtime šlo o přesný
výsledek 400 nabídek, rozdělený po 24 kartách do 17 stránek.

Stránka používá sdílenou homepage komponentu `HomeOfferCarousel`, stávající
`mapOfferRowToProductCard()`, `resolveOfferPrice()`,
`formatOfferPackaging()` a `OfferShoppingActions`. Nevznikla druhá produktová
karta, pricing kontrakt, packaging formatter ani shopping implementace.

## Audit původního toku

Původní aktivní `/hledani` používalo:

```text
/hledani
→ HomeFeedView
→ loadHomeOffersFeed()
→ fetchOffersForUserFeed()
→ omezený search feed
→ HledaniResultsDeck / HledaniOfferCards
```

Prázdný dotaz na `/hledani` záměrně vracel prázdný výsledek. Loader měl podle
sortu pevný limit a UI mohlo textem „limit dotazu 200“ působit jako oddělená
implementace přehledu. Tento tok proto nebyl vhodný jako stránka všech nabídek.

V rozpracovaném stavu již existoval návrh `/akce`. Audit návrhu odhalil dvě
mezery před dokončením:

- přímé čtení `offers_visible` nevolalo filtr interních E2E řádků;
- před stránkováním nebyly explicitně odstraněny ceny s
  `price_public_blocked` nebo kritickou cenovou anomálií.

Obě mezery jsou opravené ve stejném loaderu.

## Skutečný datový tok

```text
/akce + URL searchParams
→ parseFilters()
→ loadAkceOffersPage()
→ offers_visible, read-only čtení po blocích 500 řádků
→ filterOffersForPublicSearch()
→ runUserFacingOfferPipeline()
   (platnost, publikace, identita, cena, deduplikace)
→ preferLoyaltyRowWhenFlyerPairExists()
→ resolveOfferPrice(..., "shopping")
   (aktivní a veřejně použitelná nepodmíněná cena)
→ search / filtry / stabilní řazení s ID tie-breakerem
→ serverová stránka 24 řádků
→ enrichOffersWithCardImageUrls()
→ mapOfferRowToProductCard()
→ HomeOfferCarousel
→ OfferShoppingActions + /nabidky/[canonical-slug]
```

`offers_raw` se na `/akce` nepoužívá jako fallback. Stránka proto při prázdné
nebo chybující public view nezveřejní interní řádky.

## Vyhledávání, filtry a řazení

URL zachovává:

- `q`;
- `store`;
- `category`;
- `validity`;
- `promo`;
- `loyalty=1`;
- `min` a `max`;
- `sort`;
- `page`.

Implementované filtry vycházejí z existujících polí: obchod, kategorie,
platnost, promo typ, doložená klubová cena a cenové rozpětí nad hlavní
nepodmíněnou cenou.

Řazení:

- doporučené — doložené procento úspory, úspora v Kč, konec platnosti, ID;
- největší doložená úspora;
- nejnižší cena;
- nejnižší jednotková cena;
- končí nejdříve;
- obchod A–Z.

„Nejnovější“ nebylo přidáno, protože aktuální veřejný kontrakt nemá jedno
důvěryhodné časové pole, které by tento význam bezpečně garantovalo.

Změna filtrů odesílá formulář bez `page`, takže vždy začne na první stránce.
Stránkové odkazy naopak zachovají celý aktivní URL stav.

## `/hledani`

Historická route zůstává funkční jako alias jediného feedu:

```text
/hledani?q=maslo&sort=savings_desc&card=loyalty&timing=soon
→ /akce?q=maslo&sort=savings_desc&loyalty=1&validity=ends_soon
```

Starý parametr `nabidka` se převádí na kanonický detail
`/nabidky/[slug]`. `/hledani` už nemá druhý výsledkový loader ani druhou
kartovou implementaci.

## Změněné soubory

- `src/app/akce/page.tsx` — route, URL formulář, result count, empty/error
  stav a stránkování;
- `src/app/akce/page.module.css` — desktop a mobilní layout bez
  horizontálního overflow;
- `src/lib/akceOffersPage.ts` — veřejný loader, filtry, řazení, exact count,
  stránkování a alias URL;
- `src/lib/akceOffersPage.test.ts` — datové, bezpečnostní, stránkovací a URL
  testy;
- `src/app/akce/akcePageContract.test.ts` — kontrakt sdílené karty, aliasu a
  navigace;
- `src/app/hledani/page.tsx` — redirect alias;
- `src/components/AppNav.tsx` — viditelná položka `Akce`;
- `src/app/HomeOfferCarousel.tsx` — parametr velikosti stránky a přístupný
  název gridu při zachování homepage defaultu 18 karet;
- `docs/task-005G22A-akce-desktop-1440x1000.png`;
- `docs/task-005G22A-akce-mobile-390x844.png`;
- tento report.

## Testy

### Cílené testy

```text
npx vitest run src/lib/akceOffersPage.test.ts \
  src/app/akce/akcePageContract.test.ts \
  src/app/HomeOfferCarousel.test.ts
```

Výsledek: 3 soubory, 12 testů, vše prošlo.

Ověřeno mimo jiné:

- stránkování 50 fixture řádků na 24 + 24 + 2 bez duplicit;
- stabilní ID tie-breaker;
- fulltext bez diakritiky;
- všechny doložené filtry;
- URL round-trip a reset stránky při změně filtru;
- interní E2E, expirovaný a nepublikovaný řádek se nezobrazí;
- `price_public_blocked` a kritická cenová anomálie se nezobrazí;
- klubový filtr vyžaduje skutečnou platnou klubovou cenu;
- `/hledani` mapuje staré parametry na `/akce`;
- sdílená karta zachovává samostatné CTA a shopping listKey.

### Celá sada a statické kontroly

```text
npm test
```

Výsledek: 49 testovacích souborů, 311 testů, vše prošlo.

```text
npx tsc --noEmit
```

Výsledek: exit code 0.

```text
npx eslint src/lib/akceOffersPage.ts \
  src/lib/akceOffersPage.test.ts \
  src/app/akce/page.tsx \
  src/app/akce/akcePageContract.test.ts \
  src/app/hledani/page.tsx \
  src/components/AppNav.tsx \
  src/app/HomeOfferCarousel.tsx
```

Výsledek: exit code 0.

## Runtime ověření

Dev server byl spuštěn z `F:\kopie\setrik`. Na tomto Windows stroji bylo pro
read-only Supabase HTTPS spojení nutné pouze procesové
`NODE_USE_SYSTEM_CA=1`; `.env` ani databáze se neměnily.

Ověřený stav:

- `GET /akce` → HTTP 200;
- 400 aktivních veřejně použitelných výsledků;
- stránka 1 z 17;
- 24 karet na první stránce;
- 24 canonical odkazů `/nabidky/[slug]`;
- 24 ovladatelných akcí `Přidat`;
- stránka 2 má dalších 24 ID a průnik ID se stránkou 1 je prázdný;
- `/akce?q=maslo` → HTTP 200 a 12 odpovídajících karet;
- neexistující dotaz → HTTP 200 a explicitní empty state;
- `/hledani` zachová staré parametry v redirect cíli;
- metadata obsahují title, description, canonical `/akce` a Open Graph.

Přes DevTools emulaci:

```text
desktop:
innerWidth=1440
documentScrollWidth=1425
cards=24
detailLinks=24
addButtons=24

mobile:
innerWidth=390
documentScrollWidth=390
bodyScrollWidth=390
cards=24
detailLinks=24
addButtons=24
```

Mobil tedy nemá horizontální page overflow a nenačítá stovky karet do DOM.

## Screenshoty

- [Desktop 1440 × 1000](./task-005G22A-akce-desktop-1440x1000.png)
- [Mobil 390 × 844](./task-005G22A-akce-mobile-390x844.png)

Oba snímky jsou z neupraveného runtime. Mobilní snímek používá skutečnou
emulaci viewportu 390 × 844; CSS ani DOM nebyly během pořízení přepisovány.

## Zbývající riziko

Pro přesný počet, dynamické facety a řazení podle odvozené bezpečné ceny loader
aktuálně čte celou `offers_visible` po blocích 500 řádků, pipeline spustí na
serveru a do klienta pošle jen 24 karet. Při výrazně větší databázi bude vhodné
zavést verzované public RPC/view, které garantuje stejné cenové a publikační
semantiky a provede count, filtry a stabilní cursor pagination v databázi.
Současná implementace nemá pevný prezentační limit a na aktuálních 400
výsledcích je funkčně ověřená.

Nebyl vytvořen commit ani push.
