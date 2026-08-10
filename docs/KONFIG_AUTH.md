# Přihlášení (Supabase Auth)

## V Supabase Dashboard

1. **Authentication → Providers → Email** — zapni e-mail + heslo (výchozí).
2. **Authentication → URL Configuration**
   - **Site URL**: např. `http://localhost:3000` (vývoj) nebo produkční doména.
   - **Redirect URLs**: přidej  
     `http://localhost:3000/auth/callback`  
     a stejnou cestu na produkci (HTTPS).

Bez redirect URL potvrzení účtu e-mailem / OAuth nemusí vrátit session správně.

## SQL

Spusť **`sql/026_user_watchlist.sql`** v SQL Editoru (tabulka + RLS).

## Lokální vývoj

- Po změně `.env.local` znovu spusť `npm run dev`.
- V horní liště (když je DB připojená) je **Přihlásit** / e-mail a **Odhlásit**.

## Chování

- **Nepřihlášený**: sledované jen v `localStorage` (`setrik_watchlist_v1`).
- **Přihlášený**: při načtení přehledu se **sloučí** lokální seznam s řádky v `user_watchlist`; dál se mění přes Supabase (stejné klíče `product_key` jako u karet).
