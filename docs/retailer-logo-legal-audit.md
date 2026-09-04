# Šetřík – audit log řetězců pro legální použití log

Tento dokument je zdroj pravdy pro použití log řetězců v aplikaci Šetřík. Logo se nesmí nasadit do produkce bez ověřeného oficiálního zdroje a právního stavu `approved`.

## Stavový model

- `approved` – máme výslovně ověřený oficiální zdroj a podmínky použití pro náš účel, nebo písemný souhlas vlastníka značky.
- `pending` – oficiální zdroj existuje, ale podmínky použití pro nezávislou komerční aplikaci nejsou ještě ověřené.
- `not_approved` – podmínky použití náš účel nepovolují nebo jsme dostali zamítavé stanovisko.

## Inventář

| retailer_id | značka | oficiální web | oficiální zdroj loga | právní stav | ověřeno dne | poznámka |
|---|---|---|---|---|---|---|
| `albert` | Albert | https://www.albert.cz/ | zatím neověřeno | pending | 2026-09-04 | žádný asset se zatím nepoužívá |
| `billa` | BILLA | https://www.billa.cz/ | zatím neověřeno | pending | 2026-09-04 | oficiální web potvrzen |
| `teta` | Teta drogerie | https://www.tetadrogerie.cz/ | zatím neověřeno | pending | 2026-09-04 | oficiální web potvrzen |
| `lidl` | Lidl | https://www.lidl.cz/ | zatím neověřeno | pending | 2026-09-04 | žádný asset se zatím nepoužívá |
| `dm` | dm | https://www.dm.cz/ | press centrum, podmínky zatím jen pro redakční použití | pending | 2026-09-04 | před nasazením vyžaduje další ověření |
| `rossmann` | ROSSMANN | https://www.rossmann.cz/ | oficiální sekce „Loga“ | pending | 2026-09-04 | assety dostupné, komerční použití ještě ověřit |
| `tesco` | Tesco | https://www.itesco.cz/ | zatím neověřeno | pending | 2026-09-04 | oficiální český web potvrzen |
| `kaufland` | Kaufland | https://prodejny.kaufland.cz/ | zatím neověřeno | pending | 2026-09-04 | oficiální český web/prodejny potvrzen |
| `penny` | PENNY | https://www.penny.cz/ | oficiální tiskové centrum – loga ke stažení | pending | 2026-09-04 | assety dostupné, podmínky pro aplikaci ještě ověřit |
| `globus` | Globus | https://www.globus.cz/ | oficiální pravidla pro použití loga + loga ke stažení | pending | 2026-09-04 | nejlepší kandidát pro první úplné právní ověření |

## Technické pravidlo

- Loga budou po schválení uložena staticky v `public/store-logos/`.
- Supabase nebude kvůli logům dostávat žádné nové dotazy.
- Frontend bude zobrazovat originální logo jen pro `approved` položky.
- Pro `pending` a `not_approved` se použije neutrální Šetřík badge, který nenapodobuje chráněnou grafiku značky.
- Nepoužívat loga z Google Images, Wikipedie, Brandfetch, Pinterestu ani jiných neoficiálních zdrojů jako právní základ.
