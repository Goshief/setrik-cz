# Task 005G21C — grafická implementace hero detailu nabídky

Datum: 2026-07-27  
Checkout: `F:\kopie\setrik`  
Runtime: `http://localhost:3000`  
Referenční route: `/nabidky/maslo-250-g-albert-330`

## Výsledek

První úroveň samostatného detailu nabídky byla přestavěna podle schváleného
mockupu. Architektura Tasku 005G21B zůstala beze změny:

```text
/nabidky/[slug]
→ offer ID ze slugu
→ loadOfferDetailById()
→ OfferDetailViewModel
→ canonical redirect / detail / notFound / error
```

Hero nyní obsahuje:

- breadcrumb;
- velký produktový obrázek nebo skutečný empty image stav;
- obchod, čistý název a samostatné lidské balení;
- platnost a stav končící nabídky;
- jeden promo badge;
- výraznou hlavní veřejnou cenu;
- doloženou běžnou cenu;
- sloučenou úsporu v Kč a procentech;
- jednotkovou cenu;
- oddělenou klubovou cenu, pokud existuje;
- doloženou značku a kategorii;
- quantity ovládání;
- `Přidat do seznamu` / `V seznamu`;
- odebrání ze seznamu;
- důvěryhodnost a zdrojový odkaz pouze při doložených datech;
- jeden společný disclaimer.

Graf historie, same-product comparison, recommendation claim ani související
nabídky nebyly implementovány a nevznikly pro ně prázdné placeholder sekce.

## Vizuální implementace

### Desktop

Rozložení používá tři sloupce odpovídající mockupu:

1. velký vizuál produktu;
2. identita, platnost a cenový blok;
3. nákupní akce a případná důvěryhodnost.

Použité vizuální principy:

- čistý bílý produktový detail bez draweru;
- velká plocha obrázku s jemným neutrálním pozadím;
- modrá identita obchodu;
- červený promo badge a hlavní cena;
- přeškrtnutá referenční cena;
- zelený savings badge;
- samostatný modrý loyalty box;
- zelené primární shopping CTA;
- jemné rámečky a malé radiusy jako v mockupu.

Store logo nebylo nahrazeno falešným logem. Protože view model nemá důvěryhodný
logo kontrakt, hero používá neutrální ikonu prodejny a skutečný text obchodu.

### Mobil 390 × 844

Hero se skládá do jednoho sloupce v pořadí:

```text
breadcrumb
→ obrázek
→ obchod / název / balení
→ platnost / promo
→ ceny
→ značka / kategorie
→ shopping panel
→ disclaimer
```

Globální navigace dostala pouze minimální responsive opravu: na malém viewportu
je její seznam horizontálně rolovatelný uvnitř nav elementu. Odkaz
`Administrátor` proto již neroztahuje celý dokument mimo viewport.

## Datová pravidla

Hero renderuje výhradně `OfferDetailViewModel`.

Pro nabídku 330 runtime zobrazil:

```text
Albert
Máslo
250 g
Platí 08.05.2026 – 31.07.2026
Akční cena
46,90 Kč
Běžně 61,90 Kč
Ušetříte 15 Kč (24 %)
187,60 Kč / kg
Značka Albert
Kategorie Mléčné výrobky
```

Nezobrazily se:

- raw duplicita `0.25 0.25 kg`;
- falešné store logo;
- `Aktualizováno dnes`;
- nedoložený zdroj nebo source URL;
- falešná lokalita/dostupnost;
- graf nebo historie;
- cross-store tvrzení;
- recommendation claim;
- související fallback nabídky.

`sourceLabel`, `updatedAt` a `Zobrazit leták` se zobrazí pouze tehdy, když je
hodnota přítomna v kontraktu. Externí CTA navíc vyžaduje
`availability.hasTrustedSourceUrl=true`.

## Nákupní ovládání

Nový `OfferDetailShoppingControls` je malý client island nad existujícím
`useShoppingList`.

Tok:

```text
OfferDetailViewModel.shopping.offer + listKey
→ useShoppingList()
→ entries podle stejného listKey
→ add / increment / decrement / remove
→ localStorage a existující Supabase synchronizace
```

Chování:

- před přidáním: `1 ks`, quantity `+`/`−` bezpečně disabled;
- po přidání: `V seznamu`, quantity ovládání aktivní;
- `+`: 1 → 2;
- `−`: 2 → 1;
- samostatné `Odebrat ze seznamu`;
- po odebrání se panel vrátí na `1 ks / Přidat do seznamu`;
- nevzniká druhá shopping implementace ani nový listKey.

Runtime localStorage při quantity 2:

```json
{
  "offerId": "330",
  "storeId": "albert",
  "listKey": "p:330:albert:máslo",
  "quantity": 2
}
```

U expirovaného detailu se shopping ovládání nezobrazuje a stránka jej
neprezentuje jako aktuální nákup.

## Ověřené datové varianty

### Běžná nabídka

`/nabidky/maslo-250-g-albert-330`

- hlavní 46,90 Kč;
- běžná 61,90 Kč;
- úspora 15 Kč / 24 %;
- jednotková 187,60 Kč/kg.

### Loyalty nabídka

`/nabidky/brambory-konzumni-2-kg-albert-377`

- veřejná hlavní cena 36,90 Kč;
- běžná 51,90 Kč;
- úspora 15 Kč / 29 %;
- klubová cena 34,32 Kč je samostatná a nenahrazuje veřejnou cenu.

### Nabídka bez obrázku

`/nabidky/zmrzlina-vanilkova-1-l-albert-406`

- žádný smyšlený obrázek;
- vykreslí se explicitní `Obrázek produktu není k dispozici`;
- cenová a shopping část zůstávají funkční.

## Změněné soubory

- `src/app/nabidky/[slug]/page.tsx`
- `src/app/nabidky/[slug]/page.module.css`
- `src/app/nabidky/[slug]/OfferDetailHero.tsx`
- `src/app/nabidky/[slug]/OfferDetailShoppingControls.tsx`
- `src/app/nabidky/[slug]/OfferDetailShoppingControls.module.css`
- `src/components/AppNav.module.css`
- `src/app/nabidky/[slug]/OfferDetailHero.test.ts`
- `src/app/nabidky/[slug]/OfferDetailShoppingControls.test.ts`

Route loader, slug parser, canonical redirect, `OfferDetailViewModel`, databáze,
migrace a env nebyly v tomto tasku měněny.

## Testy

### TypeScript

```text
npx tsc --noEmit
```

Výsledek: PASS.

### Cílený ESLint

```text
npx eslint \
  "src/app/nabidky/[slug]/page.tsx" \
  "src/app/nabidky/[slug]/OfferDetailHero.tsx" \
  "src/app/nabidky/[slug]/OfferDetailShoppingControls.tsx" \
  "src/app/nabidky/[slug]/OfferDetailHero.test.ts" \
  "src/app/nabidky/[slug]/OfferDetailShoppingControls.test.ts"
```

Výsledek: PASS bez warningů.

CSS moduly nejsou v lokální ESLint konfiguraci zahrnuty.

### Cílené testy

```text
npx vitest run \
  "src/app/nabidky/[slug]/OfferDetailHero.test.ts" \
  "src/app/nabidky/[slug]/OfferDetailShoppingControls.test.ts" \
  src/lib/offerDetailViewModel.test.ts \
  src/lib/loadOfferDetail.test.ts \
  src/hooks/useShoppingList.test.ts \
  src/hooks/useShoppingListSupabase.test.ts
```

Výsledek před posledním trust testem: 6 test files, 30 testů, vše PASS.
Trust podmínka je zahrnuta v následné celé sadě.

### Celá sada

```text
npm test
```

Výsledek: 44 test files, 292 testů, vše PASS.

## Runtime ověření

### Desktop 1440 × 1000

- hero má tři sloupce;
- všechny doložené informace jsou v první úrovni;
- CTA je viditelné;
- add → quantity 2 → quantity 1 → remove funguje;
- localStorage odpovídá UI;
- `documentElement.scrollWidth === 1440`;
- hero `scrollWidth === clientWidth`;
- žádný horizontální overflow.

### Mobil 390 × 844

- hero má jeden sloupec;
- obrázek, ceny a CTA nejsou oříznuté;
- všechny shopping interakce fungují;
- localStorage odpovídá desktopu;
- `documentElement.scrollWidth === 390`;
- hero `scrollWidth === clientWidth`;
- žádný horizontální overflow.

Screenshoty:

- [desktop 1440 × 1000](./task-005G21C-hero-desktop.png)
- [mobil 390 × 844](./task-005G21C-hero-mobile.png)

## Podklady a omezení

Uživatel požadoval report
`docs/task-005G21B-canonical-offer-detail-route.md`, ale tento soubor v checkoutu
neexistuje. Použit byl skutečný report:

```text
docs/task-005G21B-offer-detail-route-contract.md
```

Zbývající datová omezení z auditu 005G21A:

- store logo není doložené;
- source URL a update timestamp chybějí;
- price history není v runtime databázi;
- canonical product ID/EAN chybí.

Tyto hodnoty nebyly nahrazeny placeholderem. Nebyla změněna databáze, migrace
ani env. Nebyl vytvořen commit ani push.
