# Šetřík – audit log řetězců pro legální použití log

Tento dokument je zdroj pravdy pro použití log řetězců v aplikaci Šetřík. Logo se nesmí nasadit do produkce bez ověřeného oficiálního zdroje a právního stavu `approved`.

## Stavový model

- `approved` – máme výslovně ověřený oficiální zdroj a podmínky použití pro náš účel, nebo písemný souhlas vlastníka značky.
- `pending` – oficiální zdroj existuje, ale podmínky použití pro nezávislou komerční aplikaci nejsou ještě ověřené.
- `not_approved` – podmínky použití náš účel nepovolují nebo jsme dostali zamítavé stanovisko.

## Inventář

| retailer_id | značka | oficiální web | oficiální zdroj loga / média | právní stav | ověřeno dne | poznámka |
|---|---|---|---|---|---|---|
| `albert` | Albert | https://www.albert.cz/ | https://www.albert.cz/news-room/kontakty | pending | 2026-09-04 | oficiální newsroom a media kontakt `czpress@albert.cz`; veřejný samostatný balík log zatím nenalezen |
| `billa` | BILLA | https://www.billa.cz/ | https://www.billa.cz/tiskove-zpravy + https://www.billa.cz/kontakty | pending | 2026-09-04 | oficiální press sekce a media kontakt `media@billa.cz`; samostatný veřejný download loga zatím nenalezen; podmínky webu výslovně chrání značky a loga |
| `teta` | Teta drogerie | https://www.tetadrogerie.cz/ | https://www.tetadrogerie.cz/o-nas/ + https://www.tetadrogerie.cz/o-nas/kontakt?typ=1 | pending | 2026-09-04 | oficiální web zobrazuje aktuální logo, ale veřejný media kit / download loga zatím nenalezen; kontakt `info@tetadrogerie.cz` |
| `lidl` | Lidl | https://www.lidl.cz/ | https://spolecnost.lidl.cz/pro-novinare/ | pending | 2026-09-04 | oficiální korporátní press centrum a presskity; media kontakt `media@lidl.cz`; samostatný univerzální logo balík zatím nenalezen |
| `dm` | dm | https://www.dm.cz/ | https://www.dm.cz/o-spolecnosti/presscentrum | pending | 2026-09-04 | oficiální press centrum; veřejně uvedené fotografie jsou určeny pro redakční použití; kontakt `press@dm.cz`; pro mapové UI je potřeba další právní potvrzení |
| `rossmann` | ROSSMANN | https://www.rossmann.cz/ | https://www.rossmann.cz/obsah/o-nas/loga | pending | 2026-09-04 | oficiální sekce „Loga“, JPG varianty a `Loga_v_krivkach.zip`; právní rozsah použití pro nezávislou aplikaci ještě ověřit |
| `tesco` | Tesco | https://www.itesco.cz/ | https://corporate.itesco.cz/media/knihovna-medii | pending | 2026-09-04 | oficiální Media library obsahuje položku „Logo Tesco“ ke stažení; media kontakt `press.cz@tesco.com`; podmínky použití ještě ověřit |
| `kaufland` | Kaufland | https://prodejny.kaufland.cz/ | https://spolecnost.kaufland.cz/pro-novinare | pending | 2026-09-04 | oficiální korporátní press centrum a media kontakt `press@kaufland.cz`; samostatný veřejný logo download zatím nenalezen |
| `penny` | PENNY | https://www.penny.cz/ | https://www.penny.cz/stranka/tiskove-centrum | pending | 2026-09-04 | oficiální tiskové centrum nabízí čtvercové a šířkové logo PENNY v PDF; media kontakt `media@penny.cz`; podmínky pro mapové UI ještě ověřit |
| `globus` | Globus | https://www.globus.cz/ | https://www.globus.cz/o-nas | pending | 2026-09-04 | oficiální stránka nabízí `pravidla-pro-pouziti-loga-globus` (PDF) a `loga-ke-stazeni` (ZIP); nejlepší kandidát pro první úplné právní ověření |

## Krok 2/10 – audit oficiálních zdrojů

Kontrola byla provedena pouze proti oficiálním webům jednotlivých řetězců. Žádný asset z neoficiálního katalogu nebyl použit jako právní základ.

### Nalezený stav

- **Přímý oficiální download loga nalezen:** ROSSMANN, Tesco, PENNY, Globus.
- **Oficiální press/media centrum nalezeno, ale veřejný univerzální logo balík zatím ne:** Albert, BILLA, Lidl, Kaufland.
- **Oficiální logo je na vlastním webu viditelné, ale veřejný media-kit/download loga zatím neověřen:** Teta.
- **Oficiální press centrum existuje, ale veřejné použití médií je formulováno pro redakční účely:** dm.

### Bezpečnostní závěr kroku 2

Samotná existence souboru „logo ke stažení“ ještě není důkaz, že jej smíme trvale používat v UI nezávislé komerční aplikace. Proto zůstává všech 10 značek ve stavu `pending` až do kroku 3 – právního posouzení konkrétních podmínek / souhlasu.

## Krok 3/10 – právní triage a cesta ke schválení

### Právní základ, na který se nespoléháme bez dalšího

Právo ochranných známek v EU umožňuje třetí straně za určitých podmínek použít cizí ochrannou známku pro identifikaci nebo odkaz na zboží/služby vlastníka známky, pokud je použití v souladu s poctivými obchodními zvyklostmi. To ale není automatické povolení ke kopírování grafického loga do UI; navíc může být relevantní i autorské právo a konkrétní brand pravidla. Šetřík proto používá konzervativní pravidlo: grafické logo jde do produkce až při `approved`.

### Rozhodovací matice pro 10 značek

| retailer_id | výsledek kroku 3 | cesta k legálnímu nasazení |
|---|---|---|
| `dm` | pending – uživatel chce značku použít; veřejné press materiály jsou popsány pro redakční účely | vyžádat písemné potvrzení na `press@dm.cz`, že oficiální logo smí být použito v mapě a seznamu prodejen Šetříku čistě k identifikaci prodejen, bez náznaku partnerství |
| `globus` | pending, vysoká připravenost | máme oficiální PDF pravidel a oficiální ZIP log; před produkčním použitím potvrdit, že pravidla „použití loga v médiích“ pokrývají dlouhodobé UI nezávislé aplikace; jinak napsat `media@globus.cz` |
| `rossmann` | pending, vysoká připravenost | oficiální sekce log existuje; vyžádat potvrzení rozsahu použití pro identifikaci poboček v aplikaci |
| `tesco` | pending, vysoká připravenost | oficiální Media library obsahuje logo; vyžádat potvrzení na `press.cz@tesco.com`, že download lze použít v nezávislé mapě prodejen |
| `penny` | pending, vysoká připravenost | oficiální tiskové centrum nabízí loga; vyžádat potvrzení na `media@penny.cz` pro dlouhodobé UI použití |
| `albert` | pending | požádat `czpress@albert.cz` o oficiální SVG/PNG + písemné potvrzení použití pouze k identifikaci poboček |
| `billa` | pending | vzhledem k výslovné ochraně značek/log požádat `media@billa.cz` o písemný souhlas a oficiální asset |
| `lidl` | pending | požádat `media@lidl.cz` o oficiální asset a souhlas pro mapové/list UI |
| `kaufland` | pending | požádat `press@kaufland.cz` o oficiální asset a souhlas pro mapové/list UI |
| `teta` | pending | požádat `info@tetadrogerie.cz` o oficiální logo soubor a souhlas s použitím k identifikaci poboček |

### Jednotná žádost o souhlas

Předmět: `Žádost o souhlas s použitím loga pro identifikaci prodejen v aplikaci Šetřík`

Textová osnova:

> Provozujeme nezávislou českou aplikaci Šetřík, která uživatelům zobrazuje veřejně dostupné informace o prodejnách a jejich akčních nabídkách. Rádi bychom vaše oficiální logo používali výhradně k identifikaci vašich prodejen v seznamu a na mapě. Logo nebude upravováno, nebude použito v reklamě Šetříku a použití nebude naznačovat partnerství, sponzorství ani podporu aplikace z vaší strany. Prosíme o potvrzení, zda je takové použití povoleno, a případně o zaslání doporučeného oficiálního SVG/PNG souboru a brand pravidel.

### Produkční pravidlo po kroku 3

- `approved`: použít pouze oficiální asset + dodržet brand manuál.
- `pending`: zobrazit neutrální Šetřík badge / textový název, ne grafickou napodobeninu loga.
- `not_approved`: originální logo nepoužít.
- U dm je technická příprava povolena, ale produkční originální logo zůstává blokované do písemného potvrzení nebo jiného dostatečně jasného oficiálního právního podkladu.

## Technické pravidlo

- Loga budou po schválení uložena staticky v `public/store-logos/`.
- Supabase nebude kvůli logům dostávat žádné nové dotazy.
- Frontend bude zobrazovat originální logo jen pro `approved` položky.
- Pro `pending` a `not_approved` se použije neutrální Šetřík badge, který nenapodobuje chráněnou grafiku značky.
- Nepoužívat loga z Google Images, Wikipedie, Brandfetch, Pinterestu ani jiných neoficiálních zdrojů jako právní základ.
