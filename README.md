# Šetřík

## Lokální vývoj

**Musíš být ve složce projektu `setrik`** (ne jen na `Desktop`). Jinak uvidíš `ENOENT: package.json` a `localhost` odmítne spojení – server se vůbec nespustí.

- **Windows:** dvojklik na **`run-dev.cmd`** ve složce `setrik`, nebo v terminálu:

```powershell
cd C:\Users\klark\Desktop\setrik
npm install
npm run dev
```

(Nezkopíruj slovo „cesta“ – musí to být **tvoje** skutečná cesta ke složce `setrik`.)

Otevři **http://localhost:3000** (Next.js vypíše port v konzoli, pokud je jiný).

> Pozor na překlep: příkaz je **`npm`**, ne `nom`.

## Další skripty

- `npm run build` – produkční build
- `npm run import:sample` – ukázkový import (viz skript)
- `npm run verify:classify` – rychlá kontrola pravidel raw vs karanténa (bez DB).
- `npm run backfill:offers-raw` – **UPDATE** všech řádků v `offers_raw` stejnou logikou jako import (`computeOffersRawDerivedFields`). Doporučeno `SUPABASE_SERVICE_ROLE_KEY` v `.env.local`. Volitelně `--dry-run` (bez UPDATE). Na konci: plný report + **kontrolní metriky** (normalized_name, unit_base, subcategory, brand_type, promo_type, pipeline_version).
- Čistý SQL backfill bez duplicity logiky není v repu (viz `sql/019_backfill_offers_raw.sql`). Ověření po běhu: `sql/019_backfill_verification_report.sql`.

## Konfigurace

- Supabase: soubor **`.env.local`** ve složce **`setrik`** — **`NEXT_PUBLIC_SUPABASE_URL`** + **buď** `NEXT_PUBLIC_SUPABASE_ANON_KEY` **nebo** `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_DEFAULT_KEY` (co ukazuje dashboard). Šablona: **`env.example`** → zkopíruj jako `.env.local`.
- Podrobnější postup: **`docs/KONFIG_SUPABASE.md`**, přihlášení a redirect URL: **`docs/KONFIG_AUTH.md`**.
- **Klíče nesdílej** (chat, screenshoty) — při úniku je v dashboardu **obnov (Regenerate)**.

## Stránky a API (stručně)

Kompletní přehled: **`docs/FUNKCE.md`**.

| Co | URL |
|----|-----|
| Nabídky (homepage) | `/` |
| **Přehled (karty, filtry)** | `/prehled` — bez historie cen v DB jsou „průměr / nejnižší“ na kartách **odhad**; prázdná DB → ukázková data |
| **Přihlášení** | `/prihlaseni` — po přihlášení se **sledované** synchronizují do DB (`user_watchlist`); viz `docs/KONFIG_AUTH.md` |
| **Přehled nástrojů (admin)** | `/admin` |
| Poslední importy (admin) | `/admin/last-import` |
| Duplicate report | `/admin/duplicate-report` |
| Duplicity mezi importy | `/admin/duplicate-between-imports` |
| Přehled API (JSON) | `GET /api` |
| Import dávky | `POST /api/import` |
| Poslední importy (JSON) | `GET /api/import/last` |
| **Healthcheck** (Supabase + view) | `GET /api/health` |
| **Export CSV** (stejné filtry jako tabulka) | `GET /api/offers/export?search=&store_id=&category=` |

## SQL migrace

Skripty jsou ve složce **`sql/`** – spouštěj je v Supabase SQL Editoru v číslovaném pořadí podle potřeby.

- **`025_offer_price_snapshots.sql`** — historie cen: tabulka + trigger při importu do `offers_raw` + backfill. Bez tohoto skriptu přehled dál používá jen heuristiku cen.
- **`026_user_watchlist.sql`** — sledované pro přihlášené uživatele (Auth). Bez něj zůstane jen `localStorage`.

Po stažení kódu spusť v kořeni projektu **`npm install`** (přibyl balíček `@supabase/ssr`).
