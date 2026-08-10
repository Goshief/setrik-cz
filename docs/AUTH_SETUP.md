# Přihlášení (Supabase Auth)

Aplikace používá [Supabase Auth](https://supabase.com/docs/guides/auth) — e-mail + heslo a případně magic link.

## 1. Proměnné prostředí

V kořeni projektu `setrik` vytvoř `.env.local` (viz `.env.example`):

```env
NEXT_PUBLIC_SUPABASE_URL=https://xxxx.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJ...
```

Po každé změně **restartuj** `npm run dev` (Next.js načte `NEXT_PUBLIC_*` jen při startu).

## 2. Supabase Dashboard — přihlášení e-mailem

1. **Authentication → Providers → Email** — zapni **Email** (Enable Email provider).
2. **Authentication → URL Configuration**:
   - **Site URL**: `http://localhost:3000` (v produkci URL nasazené aplikace).
   - **Redirect URLs** — přidej např.:
     - `http://localhost:3000/**`
     - `http://localhost:3000/auth/callback`
   Bez toho OAuth / potvrzení e-mailem přesměruje špatně nebo selže.

## 3. Databázové tabulky pro přihlášené uživatele

V **SQL Editoru** v Supabase spusť skripty v tomto pořadí (pokud ještě nejsou):

- `sql/026_user_watchlist.sql`
- `sql/027_user_shopping_list.sql`

Jinak synchronizace seznamu / sledovaných může hlásit chyby RLS.

## 4. Ověření

- Otevři `/prihlaseni` — měl by se zobrazit formulář (ne jen návod na `.env`).
- **Registrovat** vytvoří účet (pokud máš v Auth vypnuté „Confirm email“, jsi hned přihlášený).
- Po přihlášení v horní liště uvidíš e-mail a **Odhlásit**.

## 5. Časté problémy

| Problém | Řešení |
|--------|--------|
| Stránka jen s návodem na `.env` | Doplň `NEXT_PUBLIC_SUPABASE_URL` a klíč, restart dev serveru. |
| `Invalid login credentials` | Špatné heslo/e-mail nebo neexistující účet — zkus **Registrovat**. |
| Redirect po OAuth / e-mailu nefunguje | Doplň **Redirect URLs** v Supabase (bod 2). |
| `error=auth` v URL | Zkontroluj callback `/auth/callback` a log v konzoli prohlížeče / Network. |

Callback `/auth/callback` ukládá session cookies do odpovědi přesměrování podle dokumentace Supabase pro Next.js App Router.
