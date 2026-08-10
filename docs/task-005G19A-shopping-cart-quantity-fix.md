# Task 005G19A — oprava změny množství v lokálním košíku

Datum: 2026-07-27  
Runtime: `http://localhost:3000`  
Checkout: `F:\kopie\setrik`

## Potvrzený runtime

Read-only kontrola listeneru po implementaci:

- PID listeneru na portu 3000: `14160`
- command line listeneru:  
  `F:\setrik\.tools\node-v24.18.0-win-x64\node.exe F:\kopie\setrik\node_modules\next\dist\server\lib\start-server.js`
- rodičovský PID: `3088`
- startovací command line:  
  `F:\setrik\.tools\node-v24.18.0-win-x64\node.exe F:\kopie\setrik\node_modules\next\dist\bin\next dev -p 3000 -H ::`

Runtime tedy po celou dobu používal požadovaný checkout. Jiná kopie ani online verze nebyla spuštěna nebo změněna.

## Přesná příčina

Nefunkčnost nebyla společnou vadou hooku ani obou obrazovek:

1. `HomeShoppingListPanel` z `useShoppingList()` četl jen `entries` a `removeEntry`. Vykresloval statický text `{quantity} ks`, ale vůbec neměl tlačítka `+`/`−`, `onClick` ani předání `listKey`. Na homepage proto změna množství nebyla implementovaná.
2. Aktivní plná stránka není `/seznam`, ale `/muj-nakupni-seznam`. `/seznam` v tomto checkoutu vrací 404. `ShoppingListClient` na skutečné route již před opravou tlačítka i handlery měl a runtime změna `1→2→1` fungovala.
3. `useShoppingList` již obsahoval normalizaci quantity, deduplikaci podle `listKey`, lokální zápis a Supabase `UPDATE`. Vzdálená chyba se však jen zalogovala po jediném pokusu. To nesplňovalo požadavek na explicitní retry nebo rollback.

Task 005G18A tuto vadu nezpůsobil. Jeho změny se týkaly homepage produktových karet; `HomeShoppingListPanel`, `ShoppingListClient` ani quantity handlery neměnil.

## Skutečný komponentový a datový tok

```text
homepage
→ HomeFeedView
→ HomeShoppingListPanel
→ HomeShoppingListPanelView
→ onIncrement/onDecrement(entry.listKey)

/muj-nakupni-seznam
→ ShoppingListClient
→ ListEntryRow
→ onIncrement/onDecrement(entry.listKey)

oba toky
→ jediný ShoppingListProvider v src/app/layout.tsx
→ useShoppingList.incrementQuantity/decrementQuantity
→ funkční setEntries(prev => ...)
→ setShoppingListToStorage
→ localStorage["setrik_shopping_list_v1"]
→ pro přihlášeného uživatele serializovaná sync fronta
→ user_shopping_list UPDATE quantity
   WHERE list_key = ... AND user_id = ...
→ rerender všech konzumentů stejného provideru
→ přepočet totalQuantity, řádkových cen, scénářů a úspory
```

`listKey` se změnou quantity nemění a quantity není součást identity. Opakované `+` proto upravuje jediný existující záznam a nevytváří duplicitu.

`count` v hooku znamená počet různých položek (`entries.length`), zatímco `totalQuantity` je počet kusů. Badge používající `count` proto při změně jedné položky z 1 na 3 správně zůstává na jedné různé nabídce; kusové KPI a texty používající `totalQuantity` se mění 1→2→3. Všechny tyto hodnoty pocházejí ze stejného provideru.

## Provedená oprava

### Homepage panel

- Panel nyní odebírá z hooku také `incrementQuantity` a `decrementQuantity`.
- Každý řádek dostal viditelné, samostatné a přístupně pojmenované `−`, quantity a `+`.
- Oba handlery dostávají přesný `entry.listKey`.
- Quantity control je kompaktní a na šířce 390 px zůstává uvnitř panelu.
- Řádková a celková cena se dál počítá z existujícího `bestPayableOfferKc × quantity`.

### Chování `−` při quantity 1

Existující produktové pravidlo je minimum 1 a samostatná akce `Odebrat`. Toto pravidlo bylo zachováno:

- při quantity větší než 1 sníží `−` hodnotu přesně o 1;
- při quantity 1 je `−` disabled;
- položku při 1 odstraní pouze existující samostatné tlačítko `Odebrat`/`×`.

`normalizeShoppingQuantity` nadále převádí neplatnou, nulovou, zápornou, desetinnou nebo `NaN` hodnotu na bezpečné celé quantity nejméně 1.

### Vzdálená persistence

Pro přihlášeného uživatele se `UPDATE user_shopping_list` provede nejvýše dvakrát, tedy první pokus a jeden explicitní retry. Oba pokusy zachovávají filtry `list_key` a `user_id` a ověřují, že se vrátil aktualizovaný řádek.

Když oba pokusy selžou:

- chyba se nezamlčí; development log obsahuje operaci, `listKey`, předchozí a novou quantity, `userId`, `code`, `message`, `details` a `hint`;
- optimistický lokální stav a localStorage zůstávají autoritativní;
- následný remount/initial sync používá existující `mergeShoppingEntriesPreferLocal`, takže starší vzdálená quantity lokální změnu tiše nepřepíše a synchronizace se zkusí znovu.

Guest runtime neměl přihlášeného uživatele, takže v browser E2E se Supabase quantity `UPDATE` správně neodesílal. Úspěch, první chyba + retry, trvalá chyba i nulový počet zasažených řádků byly ověřeny mockovaným integračním testem.

## Změněné soubory

- `src/app/HomeShoppingListPanel.tsx`
- `src/app/HomeShoppingListPanel.module.css`
- `src/app/HomeShoppingListPanel.test.ts`
- `src/hooks/useShoppingList.ts`
- `src/hooks/useShoppingList.test.ts`
- `src/hooks/useShoppingListSupabase.test.ts`
- `docs/task-005G19A-shopping-cart-quantity-fix.md`

Produktové karty, feed, navigace, databázové schéma, migrace a environment variables změněny nebyly.

## Regresní testy

Pokryté případy:

- nová položka vznikne s quantity 1;
- `+` provede 1→2 a další `+` 2→3;
- po opakovaném `+` zůstává právě jeden záznam se stejným `listKey`;
- `−` provede 3→2 a při 1 drží definované minimum;
- dva nezávislé konzumenty `useShoppingList()` pod kořenovým providerem ihned vidí stejný stav;
- localStorage obsahuje quantity 2, 3 a znovu 2 po jednotlivých změnách;
- `totalQuantity`, řádkové součty, scénáře a úspora násobí cenu quantity;
- homepage panel předává správný `listKey` oběma handlerům;
- plná stránka zachovává funkční quantity control;
- Supabase insert ukládá quantity 1;
- Supabase update zachovává `list_key` + `user_id`;
- první vzdálená chyba vyvolá jeden retry;
- po trvalé vzdálené chybě zůstane lokální UI i localStorage na nové quantity;
- task 005G18A test produktových karet zůstává zelený.

## Příkazy a výsledky

```text
npm test -- --run src/app/HomeShoppingListPanel.test.ts src/hooks/useShoppingList.test.ts src/hooks/useShoppingListSupabase.test.ts src/app/nabidkova-karta/ShoppingListClient.test.ts src/lib/shoppingListStorage.test.ts src/lib/shoppingListScenarios.test.ts
```

Výsledek: 6 souborů, 42 testů, vše prošlo.

```text
npm test
```

Finální výsledek po všech změnách: 39 souborů, 265 testů, vše prošlo.

```text
npx tsc --noEmit
```

Výsledek: exit code 0, bez TypeScript chyb.

```text
npx eslint src/app/HomeShoppingListPanel.tsx src/app/HomeShoppingListPanel.test.ts src/hooks/useShoppingList.ts src/hooks/useShoppingList.test.ts src/hooks/useShoppingListSupabase.test.ts
```

Výsledek: exit code 0, bez ESLint chyb.

První cílený běh měl 41/42 testů: starý prezentační assertion očekával spojený text `3 ks · Lidl`, zatímco nový control oddělil quantity a obchod do dvou prvků. Assertion byl upraven tak, aby ověřoval obě skutečné hodnoty samostatně; nešlo o produkční závadu.

## Runtime před opravou

Čistý browser context, skutečná nabídka `Máslo`, offer ID `330`, stabilní key `p:330:albert:máslo`:

- homepage panel: quantity 1, cena 46,90 Kč, ale žádné `+` ani `−`;
- plná stránka `/muj-nakupni-seznam`: `+` změnilo 1→2 a `−` 2→1;
- po `+` na plné stránce localStorage obsahoval quantity 2, kusový count byl 2, úspora 30 Kč, scénáře 124 Kč / 94 Kč a řádkový součet 93,80 Kč;
- desktop i 390×844 vykazovaly stejný rozdíl: vadný byl pouze homepage panel.

## Runtime po opravě

Ověřeno headless browserem na desktopu 1440×1000 a mobilu 390×844 se stejnou skutečnou nabídkou:

| krok | quantity | počet záznamů | homepage celkem | localStorage |
|---|---:|---:|---:|---|
| přidání | 1 | 1 | 46,90 Kč | quantity 1 |
| první `+` | 2 | 1 | 93,80 Kč | quantity 2 |
| druhé `+` | 3 | 1 | 140,70 Kč | quantity 3 |
| `−` | 2 | 1 | 93,80 Kč | quantity 2 |

Na plné stránce následné `+` z 2 na 3 změnilo:

- kusový count 2→3;
- Albert 2 ks→3 ks;
- doloženou úsporu 30→45 Kč;
- scénář „dnes“ 124→186 Kč;
- scénář „počkat“/platbu 94→141 Kč;
- řádkový součet 93,80→140,70 Kč;
- coverage zůstala správně 100 %, protože se nezměnila dostupnost nabídky.

Po návratu na homepage panel bez reloadu dat ukazoval stejnou quantity 3 a celkem 140,70 Kč. Browser nezachytil žádný page error.

Na mobilu:

- panel měl souřadnice x=32 až 358 px;
- `+` i `−` byly viditelné a kliknutelné bez horizontálního posunu panelu;
- změny a souhrny byly totožné s desktopem.

Celý dokument měl již existující šířku 474 px kvůli odkazu `Administrátor` v hlavní navigaci. Audit overflow prvků našel pouze tento odkaz; nový panel ani quantity control viewport nepřekračují. Navigace je mimo rozsah tohoto tasku a nebyla změněna.

## Zachování vzhledu 005G18A

- `HomeOfferCarousel` ani jeho CSS nebyly změněny.
- Runtime stále vykreslil 18 skutečných homepage karet.
- První karta po opravě nadále obsahovala `Máslo`, samostatné `250 g`, hlavní cenu 46,90 Kč, `Běžně 61,90 Kč`, `Ušetříte 15 Kč (24 %)`, jednotkovou cenu, `Zobrazit akci` a `Přidat`.
- `src/app/HomeOfferCarousel.test.ts` prošel v plné sadě.

## Diff a zbývající rizika

Checkout má prázdný/nepoužitelný `.git` metadata adresář, takže `git status` hlásí „not a git repository“. Před změnami proto vznikly read-only baseline kopie dotčených souborů v `%TEMP%\task-005G19A-baseline` a finální změny byly zkontrolovány pomocí `git diff --no-index`. Diff obsahuje pouze homepage quantity control, jeho responsive styly, jeden retry vzdáleného quantity update, odpovídající testy a tento report.

Zbývající rizika:

- při dlouhodobém výpadku Supabase mohou selhat oba pokusy a vzdálený řádek dočasně zůstane starší; lokální snapshot se však nepřepíše a další initial sync zkusí stav znovu dorovnat;
- guest runtime nemohl doložit skutečný síťový `UPDATE`, proto je vzdálená větev ověřena integračním mockem;
- existující mobilní overflow hlavní navigace zůstává mimo rozsah.

Nebyl vytvořen commit ani push.
