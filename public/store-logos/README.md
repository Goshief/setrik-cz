# Store logos

Tento adresář je určen výhradně pro oficiální logo assety řetězců, u kterých má Šetřík ověřený právní stav `approved` v `docs/retailer-logo-legal-audit.md`.

## Povinná pravidla

1. Nevkládat logo z Google Images, Wikipedie, Brandfetch, Pinterestu ani jiného neoficiálního zdroje.
2. Nevkládat logo pouze proto, že je veřejně dostupné na webu řetězce.
3. Každý soubor musí pocházet z oficiálního media kitu / brand portálu / press centra nebo být zaslán přímo vlastníkem značky.
4. Před vložením musí být právní stav značky `approved`.
5. Logo se nesmí překreslovat, deformovat, měnit jeho barvy ani vytvářet vlastní „podobnou“ variantu.
6. Pokud značka není `approved`, frontend musí použít neutrální Šetřík badge.
7. Loga jsou statické assety aplikace; nesmějí se načítat ze Supabase ani způsobovat nové databázové dotazy.

## Aktuální stav

K 2026-09-04 není žádná z 10 značek označena jako `approved`, proto v tomto adresáři zatím nejsou produkční brand assety.

Po schválení používat názvy ve tvaru:

- `albert.svg`
- `billa.svg`
- `teta.svg`
- `lidl.svg`
- `dm.svg`
- `rossmann.svg`
- `tesco.svg`
- `kaufland.svg`
- `penny.svg`
- `globus.svg`

Případný PNG fallback pojmenovat shodně, např. `albert.png`.
