# Task 005G20A — sjednocení názvu a balení v lokálním košíku

Datum: 2026-07-27  
Runtime: `http://localhost:3000`  
Checkout: `F:\kopie\setrik`

## Potvrzený runtime

Finální read-only kontrola portu 3000:

- listener PID: `14160`
- listener command line:  
  `F:\setrik\.tools\node-v24.18.0-win-x64\node.exe F:\kopie\setrik\node_modules\next\dist\server\lib\start-server.js`
- rodičovský PID: `3088`
- startovací command line:  
  `F:\setrik\.tools\node-v24.18.0-win-x64\node.exe F:\kopie\setrik\node_modules\next\dist\bin\next dev -p 3000 -H ::`

Runtime po celou dobu používal požadovaný checkout. Jiný checkout ani online verze nebyly spuštěny nebo změněny.

## Přesná příčina

Task 005G18A vytvořil správný společný formatter `formatOfferPackaging()` v `src/lib/offerPackaging.ts`, ale renderery nákupního seznamu jej nepoužívaly.

`HomeShoppingListPanel` i `ShoppingListClient.ListEntryRow` volaly starší `formatOfferHeadingSubtitle()`. Ten skládá:

```text
displayNameFromOffer
 + pack_qty
 + pack_unit_qty
 + pack_unit
```

Pokud import obsahoval například `pack_qty=0.25` a `pack_unit_qty=0.25`, vzniklo `Máslo · 0.25 0.25 kg`. Nešlo o vadu uložené identity ani quantity, ale výhradně o chybnou prezentační cestu.

## Audit aktivních rendererů

Skutečně dosažitelná místa pracující s položkou seznamu:

1. `HomeShoppingListPanel` / `HomeShoppingListPanelView`
   - vykresluje název, balení, quantity control, obchod, řádkovou cenu a odstranění;
2. `/muj-nakupni-seznam` → `ShoppingListClient` → `ListEntryRow`
   - hlavní karta položky s názvem, balením, cenami, quantity a akcemi;
3. `ShoppingListClient` → sekce `Dokončeno`
   - dosažitelná po zaškrtnutí položky;
4. `ShoppingListClient.copyRichList`
   - textový export tlačítkem „Kopírovat seznam“;
5. `/moznosti-reseni` → `MoznostiReseniClient` → `VariantDetails`
   - rozbalitelné seznamy položek jednotlivých nákupních variant.

Kontrolované agregované komponenty, které název ani balení položky nevykreslují:

- `HomeCartStrip`;
- `HomeNabidkovaKartaPreview`;
- `HomeTopBar`;
- globální navigace a badge.

Tyto agregované komponenty nebylo potřeba měnit.

## Implementace

### Jeden společný formatter

V existujícím `offerPackaging.ts` zůstává jediná implementace formátování balení: `formatOfferPackaging()`. Soubor byl pouze doplněn o dva prezentační adaptéry, které tuto funkci volají:

- `getOfferPackagingPresentation(offer)` vrací `{ name, packaging }`;
- `formatOfferNameWithPackaging(offer)` poskytuje normalizovanou textovou variantu pro clipboard a kompaktní seznam.

Čistý název pochází ze stávajícího `displayNameFromOffer()`, který odstraňuje trailing balení z názvu. Balení vždy pochází z `formatOfferPackaging()`.

Nevznikla druhá implementace deduplikace, převodu jednotek ani multipacku.

### Homepage

`resolveHomeShoppingListRows()` nyní předává zvlášť:

- `title`, například `Čokoláda mléčná`;
- `packaging`, například `100 g`;
- původní `entry`, `store` a `rowTotal`.

DOM vykresluje název a balení jako dva samostatné elementy. Quantity control zůstává další samostatný element:

```text
Čokoláda mléčná
100 g
− 1 ks +
```

### Plná stránka

`ListEntryRow` používá stejnou prezentační dvojici. Název je v `h3`, balení v samostatném odstavci a quantity control zůstal beze změny.

Stejný formatter používají také:

- dokončené položky;
- clipboard export;
- rozbalené položky na `/moznosti-reseni`.

Při chybějícím spárovaném offeru se zobrazí pouze existující `entry.label`; balení se nevymýšlí.

## Podporované převody

Automatické testy potvrzují:

| raw data | prezentace |
|---|---|
| `0.1 + 0.1 kg` | `100 g` |
| `0.2 + 0.2 kg` | `200 g` |
| `0.25 + 0.25 kg` | `250 g` |
| `0.5 + 0.5 kg` | `500 g` |
| `1 + 1 kg` | `1 kg` |
| `1 + 1 ks` | `1 ks` |
| `1 + 1 l` | `1 l` |
| `6 + 500 ml` | `6 × 500 ml` |
| `1.5 + 1.5 kg` | `1,5 kg` |

Poslední případ ověřuje českou desetinnou čárku tam, kde převod na menší jednotku není vhodný.

## Identita a raw data

Prezentační změna se nedotýká:

- `ShoppingListEntry`;
- `listKey`;
- `offerId`, `storeId`, `nameHint` ani `label`;
- raw offer sloupců;
- localStorage schématu;
- Supabase persistence;
- algoritmu párování a výběru nejlepší nabídky.

Runtime porovnání localStorage před a po kliknutí `+` ukázalo shodné objekty a stejné `listKey`; změnila se pouze quantity první položky z 1 na 2.

## Změněné soubory

- `src/lib/offerPackaging.ts`
- `src/lib/offerPackaging.test.ts`
- `src/app/HomeShoppingListPanel.tsx`
- `src/app/HomeShoppingListPanel.module.css`
- `src/app/HomeShoppingListPanel.test.ts`
- `src/app/nabidkova-karta/ShoppingListClient.tsx`
- `src/app/nabidkova-karta/ShoppingListClient.module.css`
- `src/app/nabidkova-karta/ShoppingListClient.test.ts`
- `src/app/moznosti-reseni/MoznostiReseniClient.tsx`
- `docs/task-005G20A-shopping-list-packaging-fix.md`

Feed, databáze, migrace, environment variables, navigace, výběr nabídek a homepage produktové karty změněny nebyly.

## Regresní testy

Přidané nebo rozšířené pokrytí ověřuje:

- všechny požadované převody a multipack;
- českou desetinnou čárku;
- čistý název a samostatné balení z jedné společné prezentační funkce;
- homepage panel bez `0.25 0.25 kg`;
- plnou stránku bez raw duplicity;
- quantity text `1 ks`/`3 ks` oddělený od balení;
- cenu násobenou quantity;
- zachovaný `entry` a `listKey`;
- stávající plus, minus a remove callbacks;
- existující shopping scénáře a storage testy;
- nezměněný `HomeOfferCarousel` z Task 005G18A.

## Příkazy a výsledky

Cílený běh:

```text
npm test -- --run src/lib/offerPackaging.test.ts src/app/HomeShoppingListPanel.test.ts src/app/nabidkova-karta/ShoppingListClient.test.ts src/hooks/useShoppingList.test.ts src/lib/shoppingListScenarios.test.ts
```

Výsledek: 5 souborů, 33 testů, vše prošlo.

Finální úplná sada:

```text
npm test
```

Výsledek: 39 souborů, 270 testů, vše prošlo.

```text
npx tsc --noEmit
```

Výsledek: exit code 0, bez TypeScript chyb.

```text
npx eslint src/lib/offerPackaging.ts src/lib/offerPackaging.test.ts src/app/HomeShoppingListPanel.tsx src/app/HomeShoppingListPanel.test.ts src/app/nabidkova-karta/ShoppingListClient.tsx src/app/nabidkova-karta/ShoppingListClient.test.ts src/app/moznosti-reseni/MoznostiReseniClient.tsx
```

Výsledek: exit code 0, bez ESLint chyb.

## Runtime před změnou

V čistém browser contextu byly z homepage přidány skutečné nabídky. Panel zobrazoval například:

```text
Máslo · 0.25 0.25 kg
Hroznové víno · 0.5 0.5 kg
Mandarinky · 1 1 kg
Zakysaná smetana · 0.18 0.18 kg
Kuřecí šunka · 0.1 0.1 kg
Zmrzlina vanilková · 1 1 l
```

Stejné raw řetězce vykreslovala plná stránka. Homepage produktové karty již přitom správně ukazovaly `250 g`, `500 g`, `1 kg`, `180 g`, `100 g` a `1 l`, což potvrdilo, že formatter existuje a problém je pouze v seznamových rendererech.

## Runtime po změně

Ověřeno na desktopu 1440×1000 a mobilu 390×844 se skutečnými nabídkami:

```text
Máslo
250 g
− 1 ks +

Mandarinky
1 kg
− 1 ks +

Kuřecí šunka
100 g
− 1 ks +

Zmrzlina vanilková
1 l
− 1 ks +

Čokoláda mléčná
100 g
− 1 ks +
```

Homepage i `/muj-nakupni-seznam` zobrazily stejné názvy a balení. Žádný kontrolovaný aktivní renderer neobsahoval vzor `0.x 0.x kg`, `1 1 kg`, `1 1 l` ani `1 1 ks`.

Sekce `Dokončeno` po zaškrtnutí zobrazila:

```text
1× Máslo
250 g
```

Rozbalené detaily `/moznosti-reseni` zobrazily:

```text
1× Máslo · 250 g
1× Kuřecí šunka · 100 g
1× Čokoláda mléčná · 100 g
```

### Quantity, ceny a souhrny

Před kliknutím `+`:

- 5 různých položek / 5 ks;
- Máslo quantity 1;
- řádková cena Másla 46,90 Kč;
- homepage celkem 181,50 Kč.

Po kliknutí `+`:

- 5 různých položek / 6 ks;
- Máslo quantity 2;
- quantity control `− 2 ks +`;
- řádková cena Másla 93,80 Kč;
- homepage celkem 228,40 Kč;
- plná stránka: scénář dnes 317 Kč, platba 228 Kč a doložená úspora 89 Kč.

`−`, `+`, samostatné `×`/`Odebrat`, localStorage synchronizace a přepočty zůstaly funkční. Browser nezachytil žádný page error.

### Mobil

- `−` bylo na x=82–111 px;
- `+` bylo na x=156–184 px;
- oba buttony byly viditelné, kliknutelné a uvnitř 390px viewportu;
- názvy ani balení nebyly oříznuté.

Celostránkový `scrollWidth=474` nadále způsobuje již existující odkaz `Administrátor` v hlavní navigaci, nikoli upravené seznamové položky. Navigace je výslovně mimo rozsah a nebyla změněna.

## Zachování Task 005G18A

Homepage stále vykreslila 18 skutečných produktových karet. První karta zůstala:

```text
ALBERT
Máslo
250 g
46,90 Kč
Běžně 61,90 Kč
Ušetříte 15 Kč (24 %)
187,60 Kč / kg
Zobrazit akci
V seznamu
```

`HomeOfferCarousel.test.ts` prošel v úplné sadě. Soubory produktových karet nebyly změněny.

## Diff a zbývající rizika

Checkout má nepoužitelný/prázdný `.git` metadata adresář, takže běžný `git status` není dostupný. Před implementací byly dotčené soubory uloženy do `%TEMP%\task-005G20A-baseline` a finální změny byly kontrolovány přes `git diff --no-index`.

Diff obsahuje pouze společné prezentační adaptéry nad stávajícím formatterem, napojení aktivních seznamových rendererů, minimální styly pro oddělené balení, testy a tento report.

Položky `Okurka salátová`, `Zelí bílé` a `Máslové sušenky` nebyly v aktuálním 18položkovém runtime feedu, takže je nebylo možné doložit skutečným browser kliknutím. Jejich datové tvary `1 + 1 ks`, `1 + 1 kg` a `0.2 + 0.2 kg` jsou pokryté přímo testem společného formatteru.

Nebyl vytvořen commit ani push.
