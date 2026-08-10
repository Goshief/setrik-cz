# Task 005G18A — lokální/online parita produktových karet

Datum: 2026-07-27  
Runtime: `http://localhost:3000`  
Rozsah: pouze produktové karty v homepage sekci „Co se dnes vyplatí“ a její jediný společný disclaimer.

## Potvrzený runtime checkout

Port 3000 byl nejprve auditován read-only, bez předpokladu výchozí složky.

- PID listeneru: `14160`
- proces: `node.exe`
- skutečný working directory načtený z `RTL_USER_PROCESS_PARAMETERS.CurrentDirectory`: `F:\kopie\setrik\`
- listener command line:  
  `F:\setrik\.tools\node-v24.18.0-win-x64\node.exe F:\kopie\setrik\node_modules\next\dist\server\lib\start-server.js`
- rodičovský proces PID `3088`:  
  `F:\setrik\.tools\node-v24.18.0-win-x64\node.exe F:\kopie\setrik\node_modules\next\dist\bin\next dev -p 3000 -H ::`

Všechny změny byly provedeny výhradně v `F:\kopie\setrik`. Jiný checkout nebyl spuštěn ani upraven.

## Skutečný komponentový tok

```text
src/app/page.tsx
→ HomeFeedView
→ loadHomeOffersFeed (stávající lokální feed)
→ buildHomepageVerifiedStoragePreview (stávající pořadí/výběr)
→ mapOfferRowToProductCard
→ HomeOfferCarousel
→ OfferCardImageWithFallback
→ OfferShoppingActions
→ useShoppingList / skutečný listKey
```

Sekci identifikuje `HOME_LANDING.feedSectionTitle = "🔥 Co se dnes vyplatí"`. Produktové položky této sekce skutečně renderuje klientská komponenta `src/app/HomeOfferCarousel.tsx`. Obecnou komponentu `src/components/prehled/ProductCard.tsx` tato konkrétní homepage sekce nepoužívá.

## Výchozí stav

Prvních šest reálných runtime položek před změnou:

1. `Máslo · 0.25 0.25 kg`
2. `Hroznové víno · 0.5 0.5 kg`
3. `Mandarinky · 1 1 kg`
4. `Zakysaná smetana · 0.18 0.18 kg`
5. `Brambory konzumní · 2 2 kg`
6. `Kuřecí šunka · 0.1 0.1 kg`

Každá karta opakovala „Možný rozdíl ceny až…“, technickou mikrocopy o databázi a CTA „Přidat do Nabídkové karty“. Na mobilu byl feed horizontální carousel s částečně oříznutou další kartou.

## Provedené změny

### Hierarchie karty

`HomeOfferCarousel` nyní pro každou skutečnou nabídku vykresluje:

1. obrázek nebo explicitní „Bez obrázku“,
2. obchod,
3. čistý název produktu,
4. jedno samostatné balení,
5. platnost, pouze je-li v datech,
6. nejvýše jeden promo stav,
7. hlavní nepodmíněnou cenu,
8. `Běžně` a doloženou referenční cenu,
9. sloučené `Ušetříte X Kč (Y %)`,
10. jednotkovou cenu,
11. samostatnou klubovou cenu, je-li nižší a doložená,
12. recommendation reason z existujícího mapperu,
13. odkaz `Zobrazit akci`,
14. samostatné tlačítko `Přidat` / `V seznamu`.

Detailový odkaz již neobaluje celou kartu. Runtime kontrola všech 18 karet našla nula `a button`, takže žádné tlačítko není vnořené do odkazu.

### Ceny

Hlavní cena používá existující `resolveOfferPrice(offer, "shopping")`, tedy lokální cenový kontrakt pro nepodmíněnou cenu. Běžná cena a úspora se zobrazí jen při vyšší doložené `referencePrice`. Klubová cena se čte pouze z existujícího `price_with_loyalty_card` při potvrzeném loyalty stavu a zobrazí se samostatně jen tehdy, liší-li se od hlavní ceny.

Jednotková cena nadále používá serverem připravený `ProductCardData`. Prezentačně se pouze odstraní duplicitní měnový prefix z jednotky (`CZK/kg` → `kg`), takže výsledek je například `187,60 Kč / kg`.

### Balení

Nový čistý formatter `formatOfferPackaging()`:

- neskládá stejné `pack_qty` a `pack_unit_qty`,
- převádí desetinné kilogramy/litry do lidského formátu,
- zachovává explicitní multipacky,
- při chybějícím množství nic nevymýšlí.

Ověřené převody:

| Původní pole | Výsledek |
|---|---|
| `0.25 + 0.25 kg` | `250 g` |
| `0.5 + 0.5 kg` | `500 g` |
| `1 + 1 kg` | `1 kg` |
| `0.18 + 0.18 kg` | `180 g` |
| `1 + 1 l` | `1 l` |
| `6 + 500 ml` | `6 × 500 ml` |

Název používá stávající `card.name`, který vychází z `displayNameFromOffer`; balení se do názvu znovu nepřidává.

### Vzhled a responsive

- Produktové obrázky používají `object-fit: contain`.
- Karty mají oddělený informační a cenový blok.
- Cena je vizuálně dominantní; úspora zelená, klubová cena modrá.
- Původní horizontální carousel byl změněn na responsive grid se zachovaným pořadím prvních 18 nabídek.
- Desktop používá čtyři sloupce v dostupné hlavní ploše.
- Viewport 390 px používá jeden sloupec široký 326 px.
- Card grid má na desktopu `clientWidth = scrollWidth = 1044`.
- Card grid má na mobilu `clientWidth = scrollWidth = 326`.
- Povinné informace i obě CTA jsou uvnitř karty bez horizontálního posunu.

### Odstraněné texty

Na žádné z 18 runtime karet se již nevyskytuje:

- `Možný rozdíl ceny až…`,
- opakované `Orientační údaj — na základě dostupných letákových dat…`,
- `Přidat do Nabídkové karty`.

Pod sekcí je přesně jednou:

> Ceny a dostupnost se mohou lišit podle prodejny. Podrobnosti ověřte v nabídce obchodu.

## Zachované lokální napojení

Nebyly změněny:

- `loadHomeOffersFeed`,
- Supabase klient ani `.env.local`,
- výběr a pořadí `offers.slice(0, 18)`,
- stabilní `offer.id`, `detailPath` a `data-offer-id`,
- `mapOfferRowToProductCard`,
- `OfferShoppingActions`,
- `useShoppingList`, localStorage klíč ani výpočet `listKey`,
- homepage sekce mimo produktový feed,
- vyhledávání, Esterka, nákupní seznam a administrace.

Online data, backend, env ani ukázkové online produkty nebyly kopírovány. Veřejná online homepage byla použita jen jako reference; automatizovaný online browser request během auditu vracel HTTP 503 a neposkytl karty k DOM kontrole. Implementace proto respektuje přesnou cílovou hierarchii z tasku a existující online informační styl, nikoli online data.

## Změněné soubory

Produkční:

- `src/app/HomeOfferCarousel.tsx`
- `src/app/homeLanding.module.css`
- `src/app/homeCopy.ts`
- `src/lib/offerPackaging.ts` — nový čistý prezentační formatter

Testy:

- `src/app/HomeOfferCarousel.test.ts`
- `src/lib/offerPackaging.test.ts` — nový

Auditní artefakty:

- `docs/task-005G18A-before-desktop.png`
- `docs/task-005G18A-before-mobile.png`
- `docs/task-005G18A-after-desktop.png`
- `docs/task-005G18A-after-mobile.png`
- tento report

## Testy

### Rozšířená relevantní sada

```text
npx vitest run src/lib/offerPackaging.test.ts \
  src/app/HomeOfferCarousel.test.ts \
  src/app/homePageRequirements.test.ts \
  src/lib/mapOfferToProductCard.image.test.ts
```

Výsledek: 4 test files passed, 55 tests passed.

### Finální cílená sada po poslední úpravě jednotky

```text
npx vitest run src/lib/offerPackaging.test.ts src/app/HomeOfferCarousel.test.ts
```

Výsledek: 2 test files passed, 10 tests passed.

```text
npx eslint src/app/HomeOfferCarousel.tsx src/app/HomeOfferCarousel.test.ts \
  src/app/homeCopy.ts src/lib/offerPackaging.ts src/lib/offerPackaging.test.ts
```

Výsledek: PASS, bez výstupu.

```text
npx tsc --noEmit
```

Výsledek: PASS, exit code 0.

## Runtime ověření

Finální běžící homepage obsahovala 18 karet.

| Produkt | Balení | Hlavní / běžná cena | Úspora | Klubová cena |
|---|---|---|---|---|
| Máslo | 250 g | 46,90 / 61,90 Kč | 15 Kč (24 %) | — |
| Hroznové víno | 500 g | 52,90 / 72,90 Kč | 20 Kč (27 %) | — |
| Mandarinky | 1 kg | 41,90 / 61,90 Kč | 20 Kč (32 %) | — |
| Zakysaná smetana | 180 g | 15,90 / 22,90 Kč | 7 Kč (31 %) | — |
| Brambory konzumní | 2 kg | 36,90 / 51,90 Kč | 15 Kč (29 %) | 34,32 Kč |
| Kuřecí šunka | 100 g | 19,90 / 28,90 Kč | 9 Kč (31 %) | 18,51 Kč |

Souhrn datasetu v kartách:

- 18/18 s doloženou běžnou cenou a úsporou,
- 6/18 s klubovou cenou,
- 11/18 ověřilo fallback „Bez obrázku“,
- 18/18 má samostatný odkaz a samostatné tlačítko.

Interakce byla provedena zvlášť na desktopu i 390 × 844:

```text
Přidat
→ klik
→ V seznamu
→ homepage panel: Odebrat
→ Přidat
→ localStorage setrik_shopping_list_v1: 0 položek
```

Tím je ověřen skutečný lokální entry/listKey tok, nikoli mockované UI.

## Screenshoty

Před:

- [Desktop před](./task-005G18A-before-desktop.png)
- [Mobil 390 × 844 před](./task-005G18A-before-mobile.png)

Po:

- [Desktop po](./task-005G18A-after-desktop.png)
- [Mobil 390 × 844 po](./task-005G18A-after-mobile.png)

## Diff proti výchozímu stavu

Checkout obsahuje prázdný adresář `.git`; `git status`/běžný `git diff` proto vrací `fatal: not a git repository`. Před první změnou byly čtyři existující dotčené soubory uloženy do read-only baseline snapshotu v systémovém temp adresáři a finální stav byl porovnán pomocí `git diff --no-index`.

Potvrzený scope existujících souborů:

- `HomeOfferCarousel.tsx`: pouze struktura a prezentace homepage karty,
- `homeLanding.module.css`: pouze styly carousel/card bloku,
- `homeCopy.ts`: pouze společný disclaimer,
- `HomeOfferCarousel.test.ts`: pouze testy CTA/list stavu a jednotkové ceny.

Navíc vznikly pouze nový formatter, jeho test, screenshoty a report uvedené výše. Feed, databázové připojení ani jiné homepage komponenty nebyly změněny.

## Zbývající omezení

- Samotný card grid nemá na 390 px overflow (`326/326 px`) a žádná informace karty není oříznutá.
- Celý dokument má již ve výchozím stavu `scrollWidth 474 px` při viewportu 390 px. Diagnostika určila jediný neuzavřený přesah mimo scroll kontejnery: globální navigační odkaz `Administrátor` (`left 373`, `right 474`). Jde o jinou homepage komponentu a existoval před touto změnou; nebyl opraven, protože task současně zakazuje měnit homepage mimo produktové karty.
- Online runtime během automatizované vizuální kontroly vracel 503, takže nebylo možné uložit spolehlivý online DOM/screenshot karty. Lokální before/after screenshoty a taskem předepsaná hierarchie jsou plně doložené.

Nebyl vytvořen commit ani push.
