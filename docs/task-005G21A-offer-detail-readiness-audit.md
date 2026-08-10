# Task 005G21A — audit připravenosti detailu nabídky

Datum auditu: 2026-07-27  
Auditovaný runtime: `http://localhost:3000`  
Rozsah: pouze read-only audit aplikace a databázových čtení. Produkční kód, databáze, migrace, RLS ani env nebyly změněny.

## Shrnutí

Současné CTA `Zobrazit akci` z homepage vede na URL ve tvaru
`/hledani?nabidka=<slug>`, ale tato URL detail neotevře. Loader
`loadHomeOffersFeed()` pro `/hledani` bez parametru `q` úmyslně vrátí prázdný
seznam. Následné vyhledání nabídky podle slugu proto nemá v čem hledat a
`HledaniDetailDrawer` se nevyrenderuje.

To je primární runtime vada detailového toku. Samotný slug obsahuje koncové
`offer.id`, ale aktivní route ID neparsuje a neprovádí detailový dotaz. Nabídku
se pokouší najít přesnou shodou celého znovu sestaveného slugu uvnitř aktuálně
načteného search feedu.

Detail lze v současnosti zobrazit jen nepřirozeným workaroundem, například:

```text
/hledani?q=Máslo&nabidka=maslo-0-25-0-25-kg-albert-330
```

V takovém případě search feed obsahuje nabídku 330 a drawer ji najde. Ani tento
drawer ale není připravený na schválený návrh:

- používá raw název s duplicitním balením (`Máslo · 0.25 0.25 kg`);
- nepoužívá společný `formatOfferPackaging()` ani jednotný cenový kontrakt
  `resolveOfferPrice(offer, "shopping")`;
- nezobrazuje běžnou cenu, procentní úsporu, jednotkovou cenu, značku,
  kategorii, zdroj ani datum aktualizace;
- nemá quantity ani remove ovládání;
- sekce „Historie cen“ není skutečná časová historie, ale text odvozený z
  aktuálního řádku;
- nemá porovnání stejného produktu, související nabídky ani offer SEO;
- na mobilu zůstává pod modalem horizontální overflow stránky.

Schéma pro `offer_price_snapshots` je pouze v lokální migraci. V používaném
Supabase projektu tabulka není v PostgREST schema cache (`PGRST205`). Graf
30denní historie proto nyní nelze naplnit skutečnými daty.

`offers_visible` neobsahuje stabilní canonical product ID ani EAN. Existující
`comparable_group_key` seskupuje srovnatelné výrobky, nikoli spolehlivě tentýž
produkt. Nelze proto bezpečně tvrdit „stejný produkt v dalších obchodech“ ani
„nejnižší doložená cena stejného produktu“.

## 1. Potvrzení runtime checkoutu

Read-only kontrola listeneru a process parameters vrátila:

| Vlastnost | Hodnota |
|---|---|
| Port | `3000` |
| Listener PID | `14160` |
| Listener executable | `F:\setrik\.tools\node-v24.18.0-win-x64\node.exe` |
| Listener working directory | `F:\kopie\setrik\` |
| Listener command line | `...node.exe F:\kopie\setrik\node_modules\next\dist\server\lib\start-server.js` |
| Parent PID | `3088` |
| Parent working directory | `F:\kopie\setrik\` |
| Parent command line | `...node.exe F:\kopie\setrik\node_modules\next\dist\bin\next dev -p 3000 -H ::` |

Working directory obou procesů byl načten read-only přímo z jejich
`RTL_USER_PROCESS_PARAMETERS`, ne pouze odvozen z cesty executable.

Runtime tedy jednoznačně běží z požadovaného checkoutu
`F:\kopie\setrik`.

Používaný Supabase host je bezpečně uveden pouze jako host:

```text
qeemacnpokbklmmyidet.supabase.co
```

Přítomnost env bez vypsání hodnot:

| Proměnná | Přítomna |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | ano |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | ano |
| `SUPABASE_SERVICE_ROLE_KEY` | ne |
| `SUPABASE_URL` | ne |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_DEFAULT_KEY` | ne |

## 2. Skutečný tok kliknutí z homepage

Auditovaných šest skutečných karet v sekci „Co se dnes vyplatí“:

| Offer ID | Nabídka | Výsledný slug |
|---:|---|---|
| 330 | Máslo, Albert | `maslo-0-25-0-25-kg-albert-330` |
| 372 | Hroznové víno, Albert | `hroznove-vino-0-5-0-5-kg-albert-372` |
| 370 | Mandarinky, Albert | `mandarinky-1-1-kg-albert-370` |
| 340 | Zakysaná smetana, Albert | `zakysana-smetana-0-18-0-18-kg-albert-340` |
| 377 | Brambory konzumní, Albert | `brambory-konzumni-2-2-kg-albert-377` |
| 362 | Kuřecí šunka, Albert | `kureci-sunka-0-1-0-1-kg-albert-362` |

Výsledek byl u všech šesti shodný:

| Interakce | Skutečné chování |
|---|---|
| klik na obrázek | nenaviguje |
| klik na název | nenaviguje |
| klik na volnou plochu karty | nenaviguje |
| klik na `Zobrazit akci` | naviguje na `/hledani?nabidka=<slug>` |
| klik na `Přidat` | nenaviguje; přidá konkrétní nabídku do seznamu |
| stav po přidání | tlačítko se změní na disabled `V seznamu` |

Slug končí přesným ID stejné homepage nabídky. Cílová route však ID nepoužije,
drawer se neotevře a uživatel vidí pouze obecnou prázdnou stránku hledání.

`Přidat` mění nákupní seznam se stabilním `listKey` konkrétní nabídky a nemění
URL. Ověřený localStorage záznam odpovídal kliknutému offer ID.

Otevření `Zobrazit akci` v novém panelu funguje na úrovni browseru, ale nový
panel obsahuje stejnou nefunkční q-less URL bez detailu. Browser Back se vrací
na `/` a při testu zachoval scroll (u horních karet přesně, u nižších s rozdílem
odpovídajícím doskládání stránky po návratu).

## 3. Aktivní route, komponenty a datový tok

### Skutečný tok

```text
src/app/HomeOfferCarousel.tsx
→ card.detailPath
→ src/lib/mapOfferToProductCard.ts
→ buildOfferSlug() + hledaniOfferDetailHref()
→ Link na /hledani?nabidka=<slug>
→ src/app/hledani/page.tsx
→ src/app/HomeFeedView.tsx
→ loadHomeOffersFeed(search="", page="hledani")
→ předčasný návrat offers=[]
→ offers.find(buildOfferSlug(row) === detailSlug)
→ detailOffer=null
→ HledaniDetailDrawer se nevyrenderuje
```

Pokud se ručně přidá `q=Máslo`, tok pokračuje:

```text
loadHomeOffersFeed("Máslo", ...)
→ fetchOffersForUserFeed()
→ fetchOffersForHome()
→ offers_visible.select("*")
→ search filter extracted_name/normalized_name ILIKE "%Máslo%"
→ pipeline, loyalty/flyer merge a image enrichment
→ exact slug match ve vráceném omezeném feedu
→ mapOfferRowToProductCard()
→ src/app/HledaniDetailDrawer.tsx
```

### Přesné soubory

- `src/app/HomeOfferCarousel.tsx` — karta a jediný detailový `Link`.
- `src/lib/mapOfferToProductCard.ts` — sestaví `detailSlug` a `detailPath`.
- `src/lib/offerSlug.ts` — slug a `/hledani?nabidka=...`.
- `src/app/hledani/page.tsx` — čte `q`, `sort`, filtry a `nabidka`.
- `src/app/HomeFeedView.tsx` — načte feed, hledá exact slug a podmíněně
  renderuje drawer.
- `src/lib/loadHomeOffersFeed.ts` — vrací prázdný feed pro hledání bez `q`.
- `src/lib/fetchOffersUserFeed.ts` a `src/lib/fetchOffersVisible.ts` — feed
  pipeline a Supabase query.
- `src/app/HledaniDetailDrawer.tsx` — skutečně aktivní detailová komponenta.
- `src/lib/nabidkaDetailHelpers.ts` — doporučení a pseudo-historie.
- `src/components/shopping/OfferShoppingActions.tsx` — přidání nabídky.

Další route:

- `src/app/nabidky/[slug]/page.tsx` pouze přesměruje na
  `/hledani?nabidka=<slug>`; slug nevaliduje a nic nenačítá.
- `src/app/nabidka/[id]/page.tsx` zavolá `fetchOfferById(id)`, ale úspěšný
  výsledek následně přesměruje na stejnou nefunkční q-less URL.

### Route parametry

Aktivní detailový pokus používá:

```text
/hledani?q=<volitelný fulltext>&nabidka=<celý slug>
```

Parametr `nabidka` obsahuje lidskou část i koncové ID, například `...-330`.
Aktivní route jej porovná jako celý string. Neparsuje z něj ID.

### Supabase závislosti a filtry

Aktivní workaround nepoužívá detailový dotaz. Používá feed:

```text
offers_visible
  .select("*")
  .or(extracted_name.ilike."%q%", normalized_name.ilike."%q%")
  .order(...)
  .limit(...)
```

Volitelné feed filtry jsou `store_id =`, `category =` a `brand_type =/is null`.
Podle sortu se zkoušejí řazení přes `valid_from`, `valid_to`, `price_total`,
`store_id` a `id`.

Pokud view vrátí nula řádků, kód zkusí:

```text
offers_raw
  .select("*")
  .or(extracted_name.ilike."%q%", normalized_name.ilike."%q%")
  ...
```

Na aktivním q-less odkazu se neprovede ani tento dotaz.

Existující, ale aktivním tokem nepoužitý `fetchOfferById()` dělá:

```text
offers_visible.select("*").eq("id", parsedId).maybeSingle()
→ při chybě nebo nenalezení
offers_raw.select("*").eq("id", parsedId).maybeSingle()
```

Chyby obou dotazů se nerozliší od nenalezení; funkce vrátí `null`.

### Očekávaný a skutečný datový tvar

Očekávání současného `HomeFeedView` je pole `OfferRow[]`, které:

- obsahuje hledanou nabídku;
- obsahuje všechna pole potřebná pro `buildOfferSlug`;
- po image enrichment obsahuje URL obrázku;
- vejde se do feed limitu a aktuálních public filtrů.

Skutečný q-less tvar je:

```ts
{
  offers: [],
  feedMetrics: null,
  errorMessage: "",
  errorDetail: ""
}
```

Workaround s `q` vrací celé řádky `offers_visible`. Ověřený řádek 330 obsahuje
mimo jiné:

- `id`, `store_id`, `extracted_name`, `normalized_name`;
- `product_family_key`, `comparable_group_key`;
- `brand`, `brand_canonical`, `brand_type`;
- `category`, `category_canonical`;
- pack a multipack pole;
- veřejnou, standardní a loyalty cenu a promo příznaky;
- `valid_from`, `valid_to`, aktivní příznaky;
- jednotkovou cenu a jednotku;
- `source_type`, `import_id`, `created_at`;
- image/review a interní odvozená pole.

View neobsahuje ověřitelný `product_id`, EAN, `source_url`, pobočku, store logo
ani spolehlivé `updated_at`.

### Fallback, 404 a error chování

| URL/stav | Skutečný výsledek |
|---|---|
| validní homepage target bez `q` | HTTP 200, bez draweru, bez vysvětlení |
| validní slug s odpovídajícím `q` | HTTP 200, drawer |
| neplatný slug s `q` | HTTP 200, běžné výsledky, bez draweru a chyby |
| `/nabidky/neplatne` | redirect na `/hledani?nabidka=neplatne`, bez 404 |
| `/nabidka/999999` | Next not-found obsah a `robots=noindex`; dev response byl pozorován jako 200 |
| `/nabidka/neplatne` | stejný not-found obsah; dev response byl pozorován jako 200 |

Feed fallback na `offers_raw` řeší nulu z view, nikoli detailovou identitu.
Neexistuje fallback, který by bezpečně načetl nabídku z koncového ID slugu.

## 4. Identita: produkt versus nabídka

Současný aktivní detail formálně pracuje s konkrétním řádkem nabídky, ale
nenačítá ho podle `offer.id`. Nabídku vybere přesnou shodou odvozeného slugu v
search feedu:

```ts
offers.find((offer) => buildOfferSlug(offer) === detailSlug)
```

Není to product detail:

- `product_id` není součástí dostupného veřejného tvaru;
- EAN není dostupný;
- `product_family_key` a `comparable_group_key` jsou klasifikační klíče, nikoli
  garantovaná identita jednoho výrobku;
- slug vzniká z názvu, raw balení, obchodu a offer ID.

Workaround pro ID 330 zobrazil stejný řádek jako homepage:

| Pole | Homepage / DB | Drawer |
|---|---|---|
| offer ID | `330` | interně stejný řádek 330 |
| product ID | není dostupný | není dostupný |
| store ID | `albert` | `Albert` |
| název | Máslo | `Máslo · 0.25 0.25 kg` |
| značka | `Albert`, private label | nezobrazena |
| varianta | samostatně nedoložena | nezobrazena |
| balení | raw `0.25`, `0.25 kg`; správně 250 g | chybně `0.25 0.25 kg` |
| hlavní cena | 46,90 Kč | 46,90 Kč |
| běžná cena | 61,90 Kč | není jako cena zobrazena; zaokrouhlena v pseudo-historii |
| klubová cena | 46,90, flag false | správně pomlčka |
| jednotková cena | 187,60 Kč/kg | nezobrazena |
| promo | `sale_price` | nezobrazeno |
| platnost | 08.05.2026–31.07.2026 | zobrazena |
| obrázek | DB image pole prázdné, doplněn odvozený storage obrázek | stejný doplněný obrázek |

Pokud přesná shoda slugu v omezeném feedu projde, jiná nabídka stejného
produktu se náhodně nezobrazí. Selhání je nyní „žádný detail“, nikoli záměna.
Tento mechanismus je ale křehký: změna normalizace slugu, názvu nebo balení
starou URL zneplatní, přestože koncové offer ID zůstává správné.

## 5. Matice dat pro schválený návrh

### A. Identita

| Položka | Stav | Důkaz / poznámka |
|---|---|---|
| obrázek | dostupné a správné | Některé URL jsou odvozené image enrichmentem; nabídka 406 správně skončí placeholderem. |
| obchod a logo | chybí v databázi | `store_id` a text obchodu existují, logo ani bezpečný logo vztah ve view ne. |
| název | dostupné, ale chybně mapované | Drawer používá `formatOfferHeadingSubtitle()` a přilepí raw duplicitu balení. |
| značka | dostupné, ale nezobrazené | `brand`, `brand_canonical`, `brand_type` jsou ve view. |
| varianta | nelze spolehlivě doložit | Není ověřeno samostatné variantové ID/pole. |
| balení | dostupné, ale chybně mapované | Pack pole existují; nepoužívá se `formatOfferPackaging()`. |
| kategorie | dostupné, ale nezobrazené | `category` a `category_canonical` existují. |
| breadcrumb | dostupné, ale nezobrazené | Kategorie dovolí část hierarchie, ale route ani UI breadcrumb netvoří. |

### B. Cena

| Položka | Stav | Důkaz / poznámka |
|---|---|---|
| hlavní veřejná cena | dostupné, ale chybně mapované | Drawer čte raw `price_total` přes `parsePrice`; nepoužívá doménový resolver. U testovaných dat hodnota vyšla správně, kontrakt to negarantuje. |
| běžná/referenční cena | dostupné, ale nezobrazené | `price_standard` existuje; drawer ji schová do pseudo-historie místo cenového bloku. |
| úspora v Kč | dostupné a správné | `savingsVersusReferenceKc()` a aktuální řádky dávají doložitelný rozdíl. |
| úspora v procentech | dostupné, ale nezobrazené | Lze vypočítat ze stejné reference; UI ji nemá. |
| jednotková cena | dostupné, ale nezobrazené | `price_per_base_unit` + jednotka jsou ve view. |
| klubová cena | dostupné a správné | Zobrazí se jen s loyalty flagem; nabídka 377 ukázala 34,32 Kč vedle veřejné 36,90 Kč. |
| podmínka klubové ceny | nelze spolehlivě doložit | Dostupný je obecný loyalty flag/promo text, ne přesné podmínky programu a pobočky. |
| promo režim | dostupné, ale nezobrazené | `promo_type` a příznaky existují. |

### C. Platnost a dostupnost

| Položka | Stav | Důkaz / poznámka |
|---|---|---|
| platí od | dostupné a správné | `valid_from`, v draweru zobrazeno. |
| platí do | dostupné a správné | `valid_to`, v draweru zobrazeno. |
| `Končí dnes` | dostupné, ale nezobrazené | Lze bezpečně odvodit z `valid_to` a status date. |
| aktivní/ukončená nabídka | chybí v loaderu | Aktivní feed expired nabídky odfiltruje; detail nemá samostatný lifecycle loader. |
| lokalita | chybí v databázi | Drawer pouze vypíše „Není uvedena v datech“. |
| konkrétní prodejna | chybí v databázi | Ve veřejném tvaru není branch ID/adresa. |
| dostupnost | nemá se zobrazovat | Skladovou/prodejnovou dostupnost data nedokládají. |

### D. Důvěryhodnost

| Položka | Stav | Důkaz / poznámka |
|---|---|---|
| zdroj/leták | dostupné, ale nezobrazené | `source_type=manual` je ve view, konkrétní leták ne. |
| source URL | chybí v loaderu | Ve `offers_visible` není; anonymní read do `imports` byl odmítnut RLS (`42501`). |
| poslední aktualizace | chybí v databázi | Ověřený veřejný řádek nemá spolehlivé `updated_at`. |
| datum importu | nelze spolehlivě doložit | `import_id` a `created_at` existují, ale import metadata nejsou veřejně čitelná a `created_at` není explicitně označeno jako import time. |
| orientační charakter ceny | dostupné a správné | Drawer ho uvádí, ale zbytečně ve více disclaimerech. |
| vysvětlení výpočtu úspory | dostupné, ale chybně mapované | Je jen obecná mikrocopy; chybí konkrétní „běžně minus dnešní cena“. |

### E. Nákupní seznam

| Položka | Stav | Důkaz / poznámka |
|---|---|---|
| stav `Přidat` | dostupné a správné | Sdílené `OfferShoppingActions`. |
| stav `V seznamu` | dostupné a správné | Ověřeno runtime i localStorage. |
| quantity `− 1 ks +` | dostupné, ale nezobrazené | Hook kontrakt quantity existuje, drawer jej nevykresluje. |
| odebrání | dostupné, ale nezobrazené | Sdílený seznam umí remove, drawer nabízí jen disabled stav „v seznamu“. |
| localStorage synchronizace | dostupné a správné | Přidání z draweru používá stejný `useShoppingList` a stabilní `listKey`. |
| přihlášený uživatel/Supabase | nelze spolehlivě doložit | Kód sdílí persistence kontrakt; audit neměl přihlášenou testovací session pro end-to-end ověření detailu. |
| přepočet ceny a úspory | dostupné, ale nezobrazené | Probíhá ve sdíleném seznamu, detail neukazuje souhrny ani quantity. |

### F. Vývoj ceny

| Požadavek | Stav |
|---|---|
| skutečná historie | chybí v databázi runtime |
| zdroj historie | lokální návrh `offer_price_snapshots`, ale není nasazen |
| časové rozlišení | navržený snapshot `created_at`; žádná ověřitelná živá data |
| stabilní identita produktu | chybí |
| bezpečných 30 dnů | nelze spolehlivě doložit |
| veřejná/běžná/klubová série | chybí v databázi; návrh snapshotu ukládá jen `price_total` |
| aktuální snapshot | dostupný pouze aktuální offer row |

Read-only query na `offer_price_snapshots` vrátil:

```text
PGRST205: Could not find the table 'public.offer_price_snapshots'
in the schema cache
```

`sql/025_offer_price_snapshots.sql` tabulku navrhuje lokálně, ale runtime projekt
ji nemá nasazenou. Navržená tabulka navíc ukládá pouze `price_total` a vztah
přes store/comparable group/raw offer, nikoli oddělené veřejné, referenční a
loyalty série stabilního produktu.

Současná `historyLinesFromOffer()` nevykonává history query. Sestaví texty
„Běžně“, „Typicky“ a „Opakování“ z aktuálního řádku a jeho flagů. Nadpis
„Historie cen“ je proto zavádějící. Graf se nesmí implementovat, dokud nebudou
skutečná data.

### G. Srovnání obchodů

Pro nabídku 330 vrátil read-only dotaz na `comparable_group_key` čtyři řádky:
Lidl/Pilos, Kaufland/Pilos, Albert/Albert a Penny/Boni. Jde o srovnatelná másla
250 g, ale různé značky/private labels.

| Identifikátor | Dostupnost / bezpečnost |
|---|---|
| canonical product ID | chybí |
| EAN | chybí |
| `product_family_key` | existuje, ale není garantovaná SKU identita |
| `comparable_group_key` | existuje, záměrně širší srovnávací skupina |
| značka | existuje, u řetězců se liší |
| varianta | není stabilně doložena |
| balení | existuje a lze normalizovat |

Existující `fetchRelatedOffersForDetail()` není aktivně použitý. Zkouší:

1. stejný `comparable_group_key`,
2. fallback na stejnou kategorii,
3. stejnou značku,
4. stejný obchod.

Kategorie ani comparable group negarantují stejný produkt. Výsledky mohou být
bezpečně označeny pouze jako „srovnatelné nabídky“, nikoli „stejný produkt“.
Tabulka schváleného návrhu vyžaduje canonical SKU/EAN nebo stejně silný vztah.

Pokud bude zavedena bezpečná identita, současný `OfferRow` již umí dodat obchod,
cenu, balení, jednotkovou cenu, platnost, úsporu, loyalty flag a detailový offer
odkaz. Blokující je správné seskupení.

### H. Doporučení

`buildEsterkaSaysBullets()` a související helpery počítají recommendation text z
aktuálního řádku: ceny, reference, platnosti a flagů. Recommendation reason není
uložené redakční tvrzení a neprobíhá v něm porovnání proti všem řetězcům.

Bezpečně lze uvést například doloženou úsporu proti `price_standard` dané
nabídky. Nelze bezpečně uvést:

```text
Nejnižší doložená cena másla 250 g mezi aktuálně porovnanými řetězci.
```

Pro toto tvrzení chybí:

- stabilní identita stejného produktu;
- explicitní a úplná porovnávaná množina;
- definice aktuálnosti a lokality;
- transparentní výpočet a test shodných loyalty podmínek.

### I. Související nabídky

Existující helper umí dotazy na comparable group/kategorii, značku a obchod.
Není připojen k aktivnímu draweru. Fallback na kategorii je vhodný pouze pro
jasně označené „další nabídky v kategorii“, ne pro „stejný produkt“.

Nákupní záměr ani kurátorovaný vztah skutečně souvisejících produktů v
auditovaném veřejném tvaru doložen nebyl. Náhodné fallback produkty se nemají
zobrazit. Prázdná sekce se má vynechat.

## 6. Runtime krajní stavy a responsive

| Stav | Výsledek |
|---|---|
| běžná nabídka 330 | přes q workaround se otevře přesný řádek |
| klubová nabídka 377 | veřejná cena 36,90 Kč a loyalty 34,32 Kč jsou oddělené |
| nabídka bez obrázku 406 | zobrazí bezpečný placeholder, nevymýšlí obrázek |
| bez běžné ceny | mezi aktuálně viditelnými aktivními nabídkami nenalezena |
| bez balení | mezi aktuálně viditelnými aktivními nabídkami nenalezena |
| expirovaná nabídka | veřejný feed ji odfiltruje; samostatný detailový lifecycle není |
| neexistující ID | legacy `/nabidka/[id]` vykreslí not-found obsah |
| neplatný slug | aktivní `/hledani` tiše pokračuje bez detailu |
| přímé otevření homepage targetu | HTTP 200, drawer se neotevře |
| reload workaround URL | drawer zůstal otevřen na desktopu i mobilu |
| browser Back | návrat na homepage; scroll zachován |

Desktop 1440 × 1000:

- drawer je pravý panel široký 680 px a vysoký 1000 px;
- jeho obsah má 1268 px a scrolluje uvnitř panelu;
- nebyl naměřen horizontální overflow;
- nejde o schválený dvousloupcový detail, ale overlay nad stránkou hledání.

Mobil 390 × 844:

- panel začíná přibližně na `x=15,6 px`, je široký 374,4 px;
- jeho obsah má výšku 1421 px a scrolluje;
- samotný panel má shodný `scrollWidth/clientWidth`;
- dokument pod overlay má `scrollWidth=474 px`, tedy overflow 84 px;
- povinné budoucí sekce ani CTA v současném draweru neexistují.

Runtime text klubové a bezobrázkové nabídky stále obsahoval raw duplicity
`2 2 kg` a `1 1 l`.

## 7. SEO a interní prolinkování

| Oblast | Skutečný stav |
|---|---|
| stabilní offer URL | ne; slug je závislý na proměnlivém názvu/pack datech a active route nepoužije ID |
| title | pouze q-based search title |
| meta description | pouze obecná search description |
| canonical | `/hledani` nebo `/hledani?q=...`; parametr nabídky je odstraněn |
| Open Graph | typ `website`, bez konkrétní nabídky |
| `Product` + `Offer` JSON-LD | chybí |
| index/noindex | nabídka nemá vlastní pravidlo; invalidní active slug je indexovatelná search stránka |
| aktivní/expirovaná nabídka | nerozlišeno na detailové SEO úrovni |
| 404 | `/hledani` invalid slug nevrací 404; legacy ID má not-found obsah/noindex |
| breadcrumb JSON-LD | chybí |
| interní odkazy na obchod/kategorii/produkt | chybí |
| související nabídky | chybí |

Workaround s `q=Máslo` měl title:

```text
Máslo – porovnání letákových nabídek | Šetřík
```

Canonical byl `/hledani?q=Máslo`, bez nabídky. Nebyla nalezena žádná JSON-LD
data. Q-less target měl obecný title vyhledávání a canonical `/hledani`.

## 8. Rozdíly proti schválenému mockupu

Grafický mockup byl dodán dodatečně jako inline vizuální reference. Ukazuje
desktopovou stránku detailu, nikoli drawer:

- tmavý globální header s logem, navigací, vyhledáváním a nákupním seznamem;
- breadcrumb `Domů → Akce dnes → Albert → Máslo 250 g`;
- třísloupcový hero: velký produktový obrázek vlevo, identita a cenový blok
  uprostřed, důvěryhodnost a nákupní akce vpravo;
- červenou hlavní cenu/promo a zelenou úsporu a primární CTA;
- pod hero samostatné karty `Vývoj ceny`, `Stejný produkt v dalších
  obchodech` a `Podrobnosti nabídky`;
- ve třetí úrovni recommendation blok, širokou řadu souvisejících nabídek a
  jeden společný disclaimer;
- bílý podklad, jemné šedé rámečky, malé radiusy a vysokou informační hustotu
  bez modálního překryvu.

Současný runtime je proti tomu pravý 680px drawer nad stránkou hledání. Za
drawerem zůstává viditelný a zneaktivněný search feed, chybí globální kontext
samostatné detailové stránky a informace jsou seřazeny pouze do jednoho
vertikálního sloupce.

Mockup obsahuje ilustrativní hodnoty, které auditovaná data nedokládají nebo
nedokládají dostatečně:

- fotografii konkrétního branded obalu a logo Albert;
- `Aktualizováno dnes` a `Zdroj: leták Albert`;
- funkční odkaz `Zobrazit leták`;
- skutečnou 30denní časovou řadu veřejné a běžné ceny;
- tabulku označenou „Stejný produkt“ pro Albert, Lidl, Kaufland a Tesco;
- lokalitu `Celá ČR`;
- tvrzení o nejnižší ceně mezi hlavními řetězci;
- kurátorovaný vztah souvisejících produktů.

Tyto části jsou závaznou vizuální hierarchií, nikoli oprávněním převzít
ilustrativní hodnoty. Bez dat popsaných v kapitolách 5–7 se musejí vynechat nebo
implementovat až po doplnění důvěryhodného kontraktu. Zvlášť se nesmí z mockupu
převzít nakreslený graf, cross-store ceny, source URL, lokalita nebo
recommendation claim.

Mockup zobrazuje pouze desktop. Pro mobilní 390 × 844 variantu je závazné
textové responsive zadání; z obrázku nelze odvodit přesné mobilní skládání,
sticky CTA ani pořadí tabulek.

### První obrazovka

- současnost: pravý drawer, nikoli levý obrázek + pravý hero blok;
- logo obchodu chybí;
- název a balení nejsou odděleny;
- promo badge chybí;
- běžná cena, procentní úspora a jednotková cena chybí;
- klubová cena je oddělena správně, ale podmínka není konkrétní;
- zdroj a aktualizace chybí;
- quantity a remove chybí;
- CTA používá starý text „Přidat do Nabídkové karty“;
- `Zobrazit leták` chybí a source URL není dostupná.

### Druhá úroveň

- skutečný graf vývoje ceny není datově možný;
- tabulka stejného produktu není bezpečně možná bez SKU/EAN;
- podrobnosti nabídky jsou jen obecné texty o kartě a prodejně.

### Třetí úroveň

- doporučení existuje, ale je založené jen na aktuálním řádku;
- související nabídky nejsou vykresleny;
- disclaimer je opakován vícekrát.

### Prezentační kontrakty

Lze a má se sdílet:

- `src/lib/offerPackaging.ts`:
  `getOfferPackagingPresentation()` a `formatOfferPackaging()`;
- `src/domain/offers/priceModel.ts`:
  `resolveOfferPrice(offer, "shopping")` pro nákupní cenu a příslušné
  display/comparison režimy podle konkrétního účelu;
- `mapOfferRowToProductCard()` pro existující reference, savings, loyalty a
  image enrichment, pokud bude jeho detailový kontrakt explicitně otestován;
- `OfferShoppingActions`, `useShoppingList` a stabilní `listKey`.

Současný drawer tyto zásady porušuje raw packaging formatterem, přímým čtením
`price_total`, starou CTA mikrocopy, pseudo-historií a opakovaným disclaimerem.

## 9. Doporučená cílová architektura

1. Kanonická serverová route `/nabidky/[slug]` načte konkrétní nabídku podle
   koncového `offer.id`, ne přes search feed.
2. Loader validuje, že řádek je veřejně zobrazitelný, a z aktuálního řádku
   vytvoří canonical slug. Nesprávný, ale platný slug přesměruje na canonical;
   neexistující ID vrátí skutečný 404.
3. Server sestaví explicitní `OfferDetailViewModel`, který oddělí raw data,
   bezpečně odvozené hodnoty a nedostupné hodnoty.
4. Prezentační komponenty obdrží již normalizovaný název, balení, veřejnou
   cenu, reference, savings, loyalty, jednotkovou cenu, platnost a zdroj.
5. Malý client island řeší pouze `useShoppingList`, quantity a remove. Identita
   zůstává původní `OfferRow`/stabilní `listKey`.
6. Historie, srovnání a related sekce mají samostatné loadery a vykreslí se jen
   při splnění datového kontraktu. Prázdné nebo nedůvěryhodné sekce se vynechají.
7. `generateMetadata()` a JSON-LD se generují ze stejného detailového view
   modelu. Canonical obsahuje nabídku, ne search query.

Tato architektura zachová konkrétní `offer.id`, zabrání záměně stejnojmenných
nabídek a dovolí oddělit serverová důvěryhodná data od klientských akcí.

## 10. Doporučené pořadí následných implementačních úkolů

### 1. Detailová route a datový kontrakt

- Závislosti: žádné další UI úkoly; je to první krok.
- Soubory: `src/app/nabidky/[slug]/page.tsx`,
  `src/lib/fetchOfferById.ts`, `src/lib/offerSlug.ts`, nový detail view-model
  mapper; odstranit závislost detailu na `HomeFeedView`.
- Data: `offers_visible` podle `id`, explicitní public/lifecycle pravidla.
- Testy: ID/slug canonical redirect, přímé otevření, reload, invalid ID, 404,
  stejný offer ID jako homepage.
- Rizika: raw fallback může obejít public pravidla; chyby DB se nesmí tvářit jako
  404.
- DB změna: ne.

### 2. Hero a cenový blok

- Závislosti: úkol 1.
- Soubory: nová detail page/component/CSS, `offerPackaging.ts`,
  `priceModel.ts`, případně detail mapper.
- Data: image, store, name, brand, pack, promo, ceny, validity.
- Testy: běžná/loyalty/no-image nabídka; bez reference/pack; žádné raw
  duplicity; veřejná cena není zaměněna za loyalty.
- Rizika: různé cenové režimy a implicitně odvozené obrázky.
- DB změna: ne pro text obchodu; store logo vyžaduje nový ověřený asset vztah
  nebo DB pole.

### 3. Nákupní seznam a interakce

- Závislosti: úkoly 1–2.
- Soubory: detail client actions, `OfferShoppingActions` nebo úzce sdílená
  varianta, `useShoppingList`.
- Data: původní offer row/stabilní `listKey`, quantity.
- Testy: Přidat/V seznamu, `+`, `−`, remove při 1, localStorage, dvě hook
  instance, přihlášený rollback/retry, totals a savings.
- Rizika: nevytvořit druhý shopping-list kontrakt.
- DB změna: ne.

### 4. Historie ceny a graf

- Závislosti: úkol 1 a rozhodnutí o stabilní produktové/SKU identitě.
- Soubory: migrace/schema, history loader, graf komponenta a testy; současnou
  `historyLinesFromOffer()` nepoužít jako časovou řadu.
- Data: timestampované veřejné, referenční a loyalty ceny alespoň za 30 dnů.
- Testy: pořadí času, mezery, timezone, různé price series, méně než 30 dnů,
  žádná data = žádný graf.
- Rizika: backfill a slučování různých výrobků.
- DB změna: ano.

### 5. Srovnání obchodů

- Závislosti: canonical product ID/EAN a úkol 1.
- Soubory: comparison loader/component, canonical product mapping, offer links.
- Data: stabilní SKU, brand, variant, pack, store, ceny, validity, loyalty.
- Testy: nezaměnit různé značky/varianty/pack; přesné offer odkazy; expired
  pravidla.
- Rizika: současný `comparable_group_key` je příliš široký.
- DB změna: ano, pokud není zaveden jiný spolehlivý canonical vztah.

### 6. Podrobnosti, zdroj a důvěryhodnost

- Závislosti: úkol 1; veřejný zdrojový kontrakt.
- Soubory: detail loader/view model, veřejné view/RLS, detail sekce.
- Data: bezpečný source label/URL, import timestamp, updated timestamp,
  locality/branch pouze pokud doložené.
- Testy: source URL allowlist, chybějící zdroj, žádné interní import metadata,
  jeden disclaimer.
- Rizika: zveřejnění interního importu nebo nedůvěryhodné externí URL.
- DB změna: pravděpodobně ano (view/RLS/metadata).

### 7. Recommendation reason a související nabídky

- Závislosti: úkoly 1 a 5; případně historie z úkolu 4.
- Soubory: recommendation evidence builder, bezpečně omezený related loader,
  UI sekce.
- Data: explicitní porovnávaná množina a evidence každého tvrzení.
- Testy: tvrzení odpovídá množině; žádný random fallback; prázdná sekce se
  nevykreslí.
- Rizika: marketingové tvrzení silnější než data.
- DB změna: ne pro slabé current-offer doporučení; ano pro bezpečné cross-store
  tvrzení bez canonical identity.

### 8. SEO a strukturovaná data

- Závislosti: úkoly 1–2 a zdrojový detail kontrakt.
- Soubory: `generateMetadata` na canonical route, JSON-LD komponenta,
  sitemap/robots pravidla.
- Data: canonical URL, title/description, image, price currency, availability
  pouze pokud doložená, expiry.
- Testy: active/expired/404, canonical, OG, validní Product+Offer a
  BreadcrumbList JSON-LD.
- Rizika: deklarovat dostupnost nebo cenu, kterou detailový kontrakt
  nedokládá.
- DB změna: ne.

### 9. Mobilní responsive a E2E

- Závislosti: úkoly 1–8.
- Soubory: detail CSS/components a Playwright E2E.
- Data: všechny podporované varianty detail view modelu.
- Testy: 1440 × 1000 a 390 × 844, bez overflow, viditelná CTA, keyboard/focus,
  new tab, Back/scroll, reload, quantity/remove.
- Rizika: dlouhé názvy, chybějící sekce, graf/tabulka na 390 px.
- DB změna: ne.

## 11. Blockery a chybějící data

1. `offer_price_snapshots` není v runtime databázi nasazen.
2. Navržený snapshot neobsahuje oddělené public/reference/loyalty série.
3. Chybí canonical product ID/EAN pro bezpečné „stejný produkt“.
4. Chybí veřejně dostupná source URL a přesný letákový vztah.
5. Chybí spolehlivé datum poslední aktualizace.
6. Chybí konkrétní pobočka/lokalita a skladová dostupnost.
7. Chybí store logo kontrakt.
8. Neexistuje samostatný detail lifecycle pro expirované nabídky.
9. Mockup neposkytuje samostatný mobilní návrh; responsive řešení musí vycházet
   z textových pravidel a následného E2E ověření.
10. Audit nepoužil přihlášenou testovací session; remote shopping persistence z
    detailu proto není runtime doložena, pouze sdílí existující hook.

Tyto hodnoty se nesmějí nahradit placeholderem nebo domněnkou.

## 12. Důkazní příkazy a artefakty

Použité read-only kontroly:

- `Get-NetTCPConnection -LocalPort 3000 -State Listen`;
- `Get-CimInstance Win32_Process` pro listener a rodiče;
- read-only načtení current directory z process parameters;
- Playwright Chromium proti běžícímu `localhost:3000`;
- read-only Supabase `select` na konkrétní řádky `offers_visible`;
- read-only query na comparable group;
- read-only probe `offer_price_snapshots`;
- read-only audit zdrojových souborů přes `rg`/`Get-Content`.

Screenshoty současného draweru byly pořízeny přes q workaround, protože
skutečný homepage target žádný detail nevykreslí:

- [desktop 1440 × 1000](./task-005G21A-current-detail-desktop.png)
- [mobil 390 × 844](./task-005G21A-current-detail-mobile.png)

Screenshoty zachycují současný stav, včetně raw duplicitního balení a chybějících
částí schválené hierarchie.

Repozitářová `.git` složka je v poskytnutém workspace prázdná, takže `git
status`/diff nelze v této relaci použít jako důkaz. V rámci tasku vznikly pouze
tento auditní report a dva požadované screenshoty; nebyl vytvořen commit ani
push.
