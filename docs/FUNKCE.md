# Sada funkcí aplikace Šetřík (repo)

**Poslední sjednocení:** všechny níže uvedené funkce jsou v kódu dostupné; část SQL běží v **Supabase** (soubory ve `sql/`).

## Veřejná část

| Funkce | Kde |
|--------|-----|
| Tabulka nabídek z `offers_visible` | `/` |
| Přehled v mobilním stylu (karty, Esterka, premium náhled) | `/prehled` — rozdíl ze slev jen z **`price_standard`** (před) vs **`price_total`** (po); bez obou nebo bez slevy se % neukáže; prázdná DB → prázdný seznam (V1 bez demo karet) |
| Sledované produkty (hvězdička u karty, `localStorage`) | `/prehled` — klíč `setrik_watchlist_v1` |
| Čitelné názvy obchodů z `store_id` | `formatStoreDisplayName` — tabulka `/`, filtry, karty přehledu |
| Historie cen (snapshots) | `sql/025_offer_price_snapshots.sql` — při INSERT `offers_raw` → řádek do `offer_price_snapshots` (agregace mimo přehledové karty) |
| Úspory na `/prehled` | jen položky s `hasSale`: `price_standard` &gt; `price_total` |
| Přihlášení (Supabase Auth) | `/prihlaseni` — e-mail + heslo; callback `/auth/callback` |
| Sledované po přihlášení | tabulka `user_watchlist` + RLS; merge s `localStorage` při loginu |
| Filtry: hledání, obchod, kategorie | `/` |
| Vyhledávání v `extracted_name` **nebo** `normalized_name` | `/` |
| Sloupec Stav (aktivní / budoucí) z DB nebo z `valid_from`/`valid_to` | `OffersTable` |
| Počet zobrazených řádků (limit 200) | `/` |
| Export **CSV** aktuálních filtrů | odkaz „Stáhnout CSV“, `GET /api/offers/export` |
| Patička: odkazy na admin, health, CSV | `/` |

## Admin / debug

| Funkce | URL |
|--------|-----|
| Přehled nástrojů | `/admin` |
| Poslední importy + počty | `/admin/last-import` |
| Duplicate report | `/admin/duplicate-report` |
| Duplicity mezi importy | `/admin/duplicate-between-imports` |

## API

| Metoda | Cesta | Účel |
|--------|-------|------|
| GET | `/api` | Přehled endpointů (JSON) |
| GET | `/api/health` | Životnost Supabase + view |
| GET | `/api/health/metrics` | Metriky pipeline (input, blocked, duplicate) |
| GET | `/api/import` | Nápověda k importu |
| POST | `/api/import` | Import dávky (JSON) |
| GET | `/api/import/last` | Poslední importy (JSON) |
| GET | `/api/offers/export` | CSV export |

## Import (logika)

| Funkce | Soubor |
|--------|--------|
| Nejdřív řádek `imports`, pak řádky produktů | `importOffers.ts` |
| Klasifikace raw vs karanténa (bez DB v testu) | `importClassify.ts` |
| Odvozená pole pipeline | `computeOffersRawDerivedFields.ts` |
| Skript kontroly pravidel | `npm run verify:classify` |

## SQL (Supabase)

Spouštíš ručně v SQL Editoru — viz `sql/`, zejména:

- `022_rls_admin_read_imports.sql` — RLS pro čtení admin přehledů
- `023_offers_raw_indexes_filters.sql` — indexy filtrů
- `024_offers_raw_check_valid_range.sql` — CHECK platnosti datumů

Plán kroků: `docs/PLAN_KROKU_OPRAVY.md`.
