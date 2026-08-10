# Pořadí úkolů — Šetřík

Postupně doplňujeme produkt od prototypu k „ostrým“ datům a uživatelským funkcím.

| # | Úkol | Stav |
|---|------|------|
| 1 | **Roadmap** — tento soubor (`docs/UKOLY.md`) | hotovo |
| 2 | **Čitelné názvy obchodů** — mapa `store_id` → zobrazený název (tabulka + přehled) | hotovo |
| 3 | **Sledované produkty (localStorage)** — přidat/odebrat na kartě, počet v Esterce | hotovo |
| 4 | **Historie cen v DB** — tabulka `offer_price_snapshots` + trigger na `offers_raw`, batch stats na `/prehled` (`sql/025_…`) | hotovo (SQL spustit v Supabase) |
| 5 | **Skutečné úspory a tipy** — součet z `savingsKcForProduct` (historie: vs průměr; jinak odhad) + texty na `/prehled` | hotovo |
| 6 | **Účet (Supabase Auth)** — `/prihlaseni`, `@supabase/ssr`, `user_watchlist` (`sql/026_…`), sync sledovaných | hotovo (SQL + Redirect URLs v dashboardu) |
| 7 | **Premium** — alarm na cenu, notifikace, platba | plánováno |
| 8 | **Provoz** — joby na kontrolu importu, alerting | plánováno |

*Stav aktualizuj při dokončení úkolu.*
