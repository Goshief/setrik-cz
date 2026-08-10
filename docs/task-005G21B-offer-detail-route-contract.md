# Task 005G21B — kanonická route a datový kontrakt detailu nabídky

Datum: 2026-07-27  
Checkout: `F:\kopie\setrik`  
Runtime: `http://localhost:3000`  
Listener při zahájení: PID `14160`, parent PID `3088`

## Výsledek

Samostatný detail konkrétní nabídky nyní funguje na:

```text
/nabidky/[slug]
```

Příklad ověřený v runtime:

```text
http://localhost:3000/nabidky/maslo-250-g-albert-330
```

Route načítá jediný řádek podle koncového `offer.id`. Nepoužívá search feed,
`loadHomeOffersFeed()`, `offers.find()`, parametr `q` ani homepage feed.

## Route a identita

Tok:

```text
slug
→ parseOfferIdFromSlugParam()
→ kladné numerické ID z konce slugu
→ loadOfferDetailById(ID)
→ offers_visible.eq("id", ID).maybeSingle()
→ public/lifecycle guard
→ OfferDetailViewModel
→ buildOfferSlug(aktuální řádek)
→ render / canonical redirect / notFound / error
```

`buildOfferSlug()` používá sdílený `formatOfferPackaging()`. Nevytváří tedy raw
duplicity typu `0.25-0.25-kg`.

Ověřené slugs:

| Offer ID | Canonical slug |
|---:|---|
| 330 | `maslo-250-g-albert-330` |
| 372 | `hroznove-vino-500-g-albert-372` |
| 370 | `mandarinky-1-kg-albert-370` |
| 340 | `zakysana-smetana-180-g-albert-340` |
| 377 | `brambory-konzumni-2-kg-albert-377` |
| 362 | `kureci-sunka-100-g-albert-362` |

Homepage `detailPath` nyní míří na canonical `/nabidky/...` URL. Samostatné
tlačítko nákupního seznamu zůstává mimo detailový odkaz.

## Chování stavů

| Vstup | Interní stav | Chování |
|---|---|---|
| správný slug + existující veřejné ID | `found` | základní detail |
| starý text + správné ID | `found` | Next redirect na aktuální canonical path |
| ID ve viditelném view, ale expirované | `expired` | bezpečný archivní stav bez shopping CTA |
| neplatný slug bez ID | — | `notFound()` |
| neexistující ID | `not_found` | `notFound()` |
| interní/E2E řádek | `unavailable/internal` | bezpečný `notFound()` |
| future/nepublikovaný/neplatný řádek | `unavailable/<reason>` | bezpečný `notFound()` |
| blokovaná nebo kriticky anomální cena | `unavailable/unsafe_price` | bezpečný `notFound()` |
| Supabase/config/query chyba | `error` | explicitní log + route error boundary, nikoli 404 |

Kvůli globálnímu `src/app/loading.tsx` používá Next.js dev runtime streamed
response. U `notFound()` proto HTTP obálka v dev režimu zůstala 200, ale HTML
obsahuje interní `NEXT_HTTP_ERROR_FALLBACK;404` a route skutečně volá
`notFound()`. Canonical redirect je ze stejného důvodu ve streamu reprezentován
`NEXT_REDIRECT` + refresh instrukcí; browser skončí na canonical URL.

## Detailový loader

Nový `loadOfferDetailById()` používá:

```text
offers_visible
  .select(explicitní seznam polí)
  .eq("id", offerId)
  .maybeSingle()
```

První runtime probe odhalil, že `normalized_name_canonical` ve skutečném view
není. Pole bylo z explicitního selectu odstraněno; ostatní vybraná pole byla
ověřena proti živému read-only tvaru `offers_visible`.

Fallback na `offers_raw` se nepoužívá. Aktuální schéma negarantuje, že raw řádek
prošel stejnými public/lifecycle pravidly jako `offers_visible`; fallback by
mohl zveřejnit interní nebo nepublikovanou nabídku.

Po načtení se používají stejné public guardy jako user-facing pipeline:

- validní datum a cena;
- veřejná identita;
- future/expired;
- strict/legacy `review_status`;
- interní/E2E filtr;
- blokace veřejné ceny a kritická anomálie.

Pokud expirovaný řádek již není ve `offers_visible`, nelze jej bezpečně odlišit
od neexistujícího nebo neveřejného řádku. Loader jej v takovém případě
klasifikuje jako `not_found` a nezkouší raw fallback.

## `OfferDetailViewModel`

Explicitní serverový kontrakt je v
`src/lib/offerDetailViewModel.ts`. Obsahuje požadované skupiny:

- `identity`;
- `pricing`;
- `validity`;
- `trust`;
- `shopping`;
- `availability`.

Důležité vlastnosti:

- čistý název a normalizované balení jsou oddělené;
- hlavní veřejná cena používá
  `resolveOfferPrice(offer, "shopping")`, takže loyalty cena nepřebije
  nepodmíněnou hlavní cenu;
- loyalty cena zůstává samostatná;
- savings Kč/procenta se odvozují jen z bezpečné reference;
- jednotková cena normalizuje `CZK/kg` na `Kč / kg`;
- nedoložené hodnoty jsou `null`;
- `source_type=manual` se nevydává za letákový zdroj;
- `sourceUrl` a `updatedAt` zůstávají `null`;
- price history a same-product comparison jsou explicitně `false`;
- shopping část zachovává původní `OfferRow` a sdílený stabilní `listKey`.

Pro nabídku 330 runtime/view-model poskytl:

```text
offerId: 330
canonical: /nabidky/maslo-250-g-albert-330
name: Máslo
packaging: 250 g
store: Albert
main price: 46,90 Kč
reference: 61,90 Kč
savings: 15 Kč / 24 %
unit price: 187,60 Kč / kg
listKey: p:330:albert:máslo
```

## Základní stránka

Task nevytváří finální podobu mockupu. Přidaná stránka pouze ověřuje kontrakt a
obsahuje:

- breadcrumb;
- obrázek nebo bezpečný empty image stav;
- obchod, čistý název a samostatné balení;
- active/expired stav a platnost;
- doložené brand/category hodnoty;
- základní cenový blok;
- sdílené `OfferShoppingActions` pro aktivní nabídku;
- jeden disclaimer.

Neimplementuje graf, same-product tabulku, related produkty, store logo ani
source URL.

## Shopping identita

Do `shoppingListTypes.ts` byl přidán společný
`shoppingListKeyForOffer()`. Stejný helper používají:

- `OfferDetailViewModel.shopping.listKey`;
- `useShoppingList().previewKeyForOffer()`.

Runtime desktop i mobil:

```text
Přidat do seznamu
→ V seznamu (disabled)
→ localStorage quantity=1
→ listKey p:330:albert:máslo
```

## Změněné soubory

### Route a loader

- `src/app/nabidky/[slug]/page.tsx`
- `src/app/nabidky/[slug]/page.module.css`
- `src/app/nabidky/[slug]/error.tsx`
- `src/app/nabidky/[slug]/not-found.tsx`
- `src/app/nabidka/[id]/page.tsx`
- `src/lib/loadOfferDetail.ts`
- `src/lib/fetchOfferById.ts`
- `src/lib/offerDetailViewModel.ts`

### Sdílená identita a odkazy

- `src/lib/offerSlug.ts`
- `src/lib/mapOfferToProductCard.ts`
- `src/lib/shoppingListTypes.ts`
- `src/hooks/useShoppingList.ts`

### Testy

- `src/lib/offerSlug.test.ts`
- `src/lib/offerDetailViewModel.test.ts`
- `src/lib/loadOfferDetail.test.ts`
- `src/app/HomeOfferCarousel.test.ts`

## Testy

### TypeScript

```text
npx tsc --noEmit
```

Výsledek: PASS.

### Cílený ESLint

```text
npx eslint <všechny změněné TS/TSX a testovací soubory>
```

Výsledek: PASS, bez warningů.

### Cílené testy

```text
npx vitest run \
  src/lib/offerSlug.test.ts \
  src/lib/offerDetailViewModel.test.ts \
  src/lib/loadOfferDetail.test.ts \
  src/app/HomeOfferCarousel.test.ts
```

Výsledek: 4 test files, 19 testů, vše PASS.

První rozšířený cílený běh s pricing/packaging/shopping regresí:

```text
npx vitest run \
  src/lib/offerSlug.test.ts \
  src/lib/offerDetailViewModel.test.ts \
  src/lib/loadOfferDetail.test.ts \
  src/app/HomeOfferCarousel.test.ts \
  src/lib/offerPackaging.test.ts \
  src/domain/offers/priceModel.test.ts \
  src/hooks/useShoppingList.test.ts \
  src/hooks/useShoppingListSupabase.test.ts
```

Výsledek prvního běhu: 80 testů PASS a jeden nově přidaný negativní parser
test FAIL (`nabidka--1`). Parser byl zpřísněn. Následný cílený běh 19 testů a
celá sada níže, která zahrnuje všechny stejné testy, prošly.

### Celá sada

```text
npm test
```

Výsledek: 42 test files, 286 testů, vše PASS.

## Runtime ověření

Desktop 1440 × 1000:

- canonical URL renderuje offer ID 330;
- title/heading je `Máslo`;
- balení je samostatně `250 g`;
- raw `0.25 0.25 kg` není přítomno;
- canonical metadata ukazují na stejnou URL;
- `Přidat do seznamu` přejde na `V seznamu`;
- localStorage obsahuje stejný listKey a quantity 1;
- detail nemá horizontální overflow.

Mobil 390 × 844:

- detail se skládá do jednoho sloupce;
- image, identita, ceny a CTA jsou ovladatelné;
- samotný detail nemá interní horizontální overflow;
- shopping stav a localStorage odpovídají desktopu.

Celý dokument má na mobilu nadále preexistující overflow 84 px. DOM audit ho
jednoznačně přiřadil odkazu `Administrátor` v globálním `AppNav`, nikoli nové
detailové stránce. Navigace není součástí Task 005G21B a nebyla měněna.

Ověřené navigační scénáře:

| Scénář | Výsledek |
|---|---|
| canonical offer 330 | detail, přesné ID 330 |
| `/nabidky/stary-text-330` | browser skončí na `/nabidky/maslo-250-g-albert-330` |
| `/nabidky/neplatne` | Next `notFound()` |
| `/nabidky/neznamy-999999` | Next `notFound()` |
| `/nabidka/330` | legacy redirect na canonical route |
| homepage CTA | prvních šest hrefů používá `/nabidky/<canonical-slug>` |

## Zbývající omezení

- Expirovaný řádek lze rozlišit jen tehdy, pokud jej vrátí `offers_visible`.
- Globální `loading.tsx` způsobuje streamed dev status obálku u redirect/404.
- Source URL, update timestamp, history a canonical product ID/EAN stále
  chybějí podle auditu 005G21A.
- Základní layout není implementací finálního mockupu.
- `.git` adresář je v poskytnutém workspace prázdný, proto nebylo možné použít
  `git status` nebo `git diff`. Nebyl vytvořen commit ani push.
