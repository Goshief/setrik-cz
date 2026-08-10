# Propojení Supabase se Šetříkem

## Minimální `.env.local` (v kořeni `setrik/`)

1. **URL projektu**  
   Supabase → **Settings → API → Project URL**  
   → `NEXT_PUBLIC_SUPABASE_URL=https://….supabase.co`

2. **Klíč (jedna z možností)**  
   - **anon / public** (JWT začíná `eyJ…`) → `NEXT_PUBLIC_SUPABASE_ANON_KEY=…`  
   - nebo **publishable** (`sb_publishable_…`) → `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_DEFAULT_KEY=…`  

   Aplikace bere **nejdřív anon**, pokud chybí, použije publishable (stejná logika ve `src/lib/supabaseEnv.ts`).

3. Ulož soubor a **restartuj** dev server (`Ctrl+C`, pak `npm run dev`).

## Ověření

- V horní liště: štítek **DB připojena**.
- `GET /api/health` → `"ok": true`, `"supabase": "ok"`.

## Časté chyby

- **Mezera na konci řádku** v `.env` — kód teď hodnoty trimuje, ale raději mezery neměj.
- **Špatná složka** — `.env.local` musí být ve **`setrik`**, ne na `Desktop`.
- **Změna env za běhu** — Next načte `NEXT_PUBLIC_*` při startu; po úpravě vždy restart dev serveru.

## Nasazení (Vercel / jinde)

V panelu hostingu nastav stejné **`NEXT_PUBLIC_***` proměnné** jako lokálně (bez commitu do Gitu).
