# Šetřík — shrnutí aplikace

## Co to je

**Šetřík** je webová aplikace (Next.js 16, React 19) pro prohlížení letákových nabídek z obchodů. Data pocházejí z Supabase (view `offers_visible`). Aplikace nabízí srovnání cen, odhad úspor, nákupní seznam a gamifikaci („Zrnka“).

---

## Hlavní funkce a stránky

| Cesta | Účel |
|-------|------|
| `/` | **Úvodní stránka** — tabulka nabídek s filtry (hledání, obchod, kategorie, typ značky), řazení, sloupce Cena před slevou / Úspora / Cena po slevě, tlačítko „Přidat do seznamu“, souhrn úspor, export CSV |
| `/prehled` | **Přehled** — mobilní styl s kartami, sledované (hvězdička), export. Bez DB → ukázková data |
| `/nabidkova-karta` | **Nabídková karta** — položky (produkt / kategorie / produkt v obchodě), odhad úhrady a úspor, zaškrtávání, sync s účtem po přihlášení (`/nakupni-seznam` přesměruje sem) |
| `/zrnka` | **Zrnka** — gamifikace: denní úkoly, streak, odměny (demo v localStorage, žebříček z DB) |
| `/prihlaseni` | Přihlášení přes Supabase Auth (e-mail + heslo) |
| `/admin` | Přehled admin nástrojů |
| `/admin/qa` | QA analýza nabídek |
| `/admin/last-import` | Poslední importy |
| `/admin/duplicate-report` | Report duplicit |
| `/admin/duplicate-between-imports` | Duplicity mezi importy |

---

## API

| Metoda | Cesta | Účel |
|--------|-------|------|
| GET | `/api` | Přehled endpointů (JSON) |
| GET | `/api/health` | Kontrola Supabase + view |
| GET | `/api/health/metrics` | Metriky pipeline (blokované, duplicity) |
| GET | `/api/offers/export` | CSV export (stejné filtry jako tabulka) |
| POST | `/api/import` | Import dávky JSON |
| GET | `/api/import/last` | Poslední importy (JSON) |

---

## Tok dat: Supabase → pipeline → UI

1. **Dotazy** na view `offers_visible` přes `fetchOffersForHome` / `fetchOffersUserFeed`
2. **Pipeline** (`runUserFacingOfferPipeline`): filtr platnosti, publikace, deduplikace, preferování věrnostní ceny před letákem
3. **Mapování** `OfferRow` → `ProductCardData` pro karty; tabulka používá `OfferRow` přímo

---

## Technické závislosti

- **Supabase** — Auth, Postgres (offers_visible, user_watchlist, user_shopping_list, …)
- **@supabase/ssr** — session v cookies (middleware, auth callback)
- **Tailwind** — styly
- **Vitest** — unit testy

---

## Konfigurace

- `.env.local`: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`
- SQL migrace ve složce `sql/` (spouštět v pořadí)
- Viz `docs/AUTH_SETUP.md` pro přihlášení a Redirect URLs
