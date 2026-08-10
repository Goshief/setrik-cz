# Plán kroků — opravy a vylepšení Šetřík

Postupuj **od shora**. Po každém bloku ověř build (`npm run build`) a chování v aplikaci.

---

## Fáze 0 — Provoz (vždy první)

| # | Krok | Proč |
|---|------|------|
| 0.1 | Spouštět příkazy v `C:\Users\klark\Desktop\setrik` (ne z Desktop) | Jinak `ENOENT: package.json` |
| 0.2 | Po větších změnách: smazat `.next`, pak `npm run dev` | Čistá cache |
| 0.3 | Zálohovat `.env.local` mimo git | Bezpečné klíče |

---

## Fáze 1 — Databáze (Supabase SQL Editor)

| # | Krok | Poznámka |
|---|------|----------|
| 1.1 | Ověřit / doplnit view **`offers_visible`** nad `offers_raw` (filtrovat prošlé nabídky) | Bez něj homepage nemá smysl |
| 1.2 | Přidat **`CHECK (valid_to >= valid_from)`** na `offers_raw`, kde oba sloupce NOT NULL | Doplní kód v importeru |
| 1.3 | Zvážit **`CHECK (trim(extracted_name) <> '')`** nebo nechat jen importer + karanténu | Konzistence s kódem |
| 1.4 | Indexy: **`store_id`**, **`category`**, **`valid_from`** (podle dotazů z homepage) | Výkon filtrů |

---

## Fáze 2 — Schéma vs roadmapa (volitelné rozšíření)

| # | Krok |
|---|------|
| 2.1 | Sloupce `parse_status` / `parse_notes` na `offers_raw` + zápis z importu při chybě parsování |
| 2.2 | `promo_note` pokud chybí u promo řádků |
| 2.3 | Tabulka **kategorií** + FK místo jen textu (větší zásah) |

---

## Fáze 3 — Kód aplikace

| # | Krok | Stav |
|---|------|------|
| 3.1 | Typy `ImportBatchMeta` / `ImportRunOptions` + `meta` s `batch_no`, `note`, `source_url` | **Hotovo** (`importOffers.ts`) |
| 3.2 | `GET /api/import/last` + stránka `/admin/last-import` | **Hotovo** |
| 3.3 | Vyhledávání: `extracted_name` OR `normalized_name` + sanitize LIKE | **Hotovo** · fulltext viz `sql/025_fulltext_search_note.md` |
| 3.4 | Admin duplicate stránky: `formatSupabaseError` | **Hotovo** |
| 3.5 | Skript `npm run verify:classify` | **Hotovo** |
| 1.x | SQL `023` indexy filtrů, `024` CHECK platnost | **Soubory v `sql/`** — spustit v Supabase |

---

## Fáze 4 — Kvalita a testy

| # | Krok | Stav |
|---|------|--------|
| 4.1 | `npm run verify:classify` | **Hotovo** |
| 4.2 | Kontrolní dotazy po importu | *manuálně / admin last-import* |

## Fáze 5 — Provoz / UX

| # | Krok | Stav |
|---|------|--------|
| 5.1 | `GET /api/health` – kontrola Supabase + `offers_visible` | **Hotovo** |
| 5.2 | Metadata + `lang="cs"` v root layoutu | **Hotovo** |
| 5.3 | Export CSV + počet řádků na homepage | **Hotovo** |

---

## Sada funkcí v aplikaci (kód)

| Oblast | Stav |
|--------|------|
| Homepage: filtry, tabulka, stav, CSV, počet řádků, patička | ✅ `docs/FUNKCE.md` |
| `/admin` přehled + propojené admin stránky | ✅ |
| API: `/api`, health, import, last, export | ✅ |

*DB kroky (fáze 1–2) řešíš v Supabase podle `sql/`.*

---

*Další várky kroků doplňujeme podle priorit — viz chat.*
