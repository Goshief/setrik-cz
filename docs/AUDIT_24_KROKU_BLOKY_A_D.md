# Audit 24 kroků (Bloky A–D) vs. repozitář `setrik`

**Účel:** Ověřit, co je **splněno v kódu (Cursor)**, co je jen ve **SQL migracích** (`sql/`), a co musíš **doplnit v živé DB** (Supabase), pokud se liší od migrací.

**Legenda**

| Značka | Význam |
|--------|--------|
| **Kód ANO** | Ověřitelné v `src/` (logika běží). |
| **SQL ANO** | Migrace ve `sql/*.sql` to přidává / dokumentuje. |
| **SQL N/A** | V repu není DDL (`CREATE TABLE offers_raw` není celé v repu). |
| **Mezera** | Roadmapa / checklist očekává věc, která v repu chybí nebo je jen částečně. |

---

## BLOK A — Základ appky

### 1. Import dávky

| Vrstva | Stav | Poznámka |
|--------|------|----------|
| **Kód** | **ANO** | `runImportBatch` v `src/lib/importOffers.ts` **nejprve** `insert` do `imports`, pak `.select("id").single()`, pak teprve smyčka produktů → `offers_raw` / `offers_quarantine`. |
| **SQL** | **ČÁSTEČNĚ** | `sql/001_imports_and_quarantine.sql`: tabulka `imports` má `id`, `created_at`, `source`, `meta`. **Není** v této migraci `source_type`, `source_url`, `batch_no` — pokud je máš v Supabase, je to **rozšíření mimo tento soubor**. |
| **API** | **ANO** | `POST /api/import` volá `runImportBatch` (`src/app/api/import/route.ts`). |

**Závěr kroku 1:** Pořadí „nejprve imports, pak data“ je v kódu **splněno**. Schéma `imports` v repu = minimální; sloupce jako `batch_no` musí sedět s tvou DB.

---

### 2. Povinná pole

| Vrstva | Stav | Poznámka |
|--------|------|----------|
| **Kód** | **ANO (karanténa)** | `classifyImportProduct`: bez `store_id`, `source_type`, `currency`, prázdného názvu, bez ceny / záporné ceny → **ne** `offers_raw`, ale **karanténa** s `quarantine_reason`. |
| **Kód** | **ČÁSTEČNĚ** | Prázdný `extracted_name` jen po trim → karanténa (`missing_name`). Samostatný **CHECK** `trim(extracted_name) <> ''` v repu **není** (záleží na DB). |
| **SQL** | **N/A** | Definice `NOT NULL` na `offers_raw` v repu **není** — nelze z repu potvrdit `valid_to NOT NULL` ani DB constraint na trim názvu. |

**Závěr kroku 2:** Aplikační validace + karanténa **ano**; **úplné** SQL constrainty musíš ověřit v Supabase / doplnit migrací.

---

### 3. Platnost nabídky (`valid_from` / `valid_to`)

| Vrstva | Stav | Poznámka |
|--------|------|----------|
| **Kód** | **ANO** | Pokud jsou **obě** datum vyplněná a nejsou parseovatelná nebo `valid_to < valid_from` → `invalid_date_range` → karanténa. |
| **SQL** | **Mezera** | `CHECK (valid_to >= valid_from)` v repu **není** — doporučeno přidat v DB. |

---

### 4. Karanténa

| Vrstva | Stav | Poznámka |
|--------|------|----------|
| **Kód** | **ANO** | `insertQuarantine(importId, reason, product)` ukládá **celý produkt** jako `payload` (JSON). |
| **SQL** | **ANO** | `offers_quarantine`: `import_id`, `quarantine_reason`, `payload` jsonb (`sql/001`). Sloupec se jmenuje **`payload`**, ne `raw_payload` / `original_row_json` — funkčně **audit řádku** tam je. |
| **Rozšíření** | **Mezera** | Pokud checklist vyžaduje pojmenování `raw_payload`, jde o **alias / rename** ve view nebo nový sloupec. |

---

### 5. Audit / provenance — základ

| Vrstva | Stav | Poznámka |
|--------|------|----------|
| **Kód** | **ČÁSTEČNĚ** | `imports.meta` lze plnit z API; řádek má `import_id`; odvozená pole z pipeline (`computeOffersRawDerivedFields`). |
| **SQL** | **ČÁSTEČNĚ** | `sql/016_offers_raw_pipeline_audit.sql`: `pipeline_version`, `pipeline_note` na `offers_raw`. |
| **Mezera** | | `source_row_hash`, `row_fingerprint`, historie rozhodnutí — v repu **nejsou**. |

---

### 6. Frontendové view (`offers_visible`)

| Vrstva | Stav | Poznámka |
|--------|------|----------|
| **SQL** | **DDL v repu N/A** | Definice **view** v repozitáři **není** (`sql/002_offers_visible_expected_columns.md` jen dokumentace). |
| **Kód** | **ANO** | Homepage čte z `offers_visible` přes `select('*')` (`src/app/page.tsx`). |

**Závěr kroku 6:** View musí existovat **v Supabase**; roadmapa „SQL view“ = **tvoje instance**, ne soubor v gitu.

---

### 7. Budoucí vs minulá nabídka

| Vrstva | Stav | Poznámka |
|--------|------|----------|
| **Kód** | **ANO (UI)** | `getOfferDisplayStatus` v `src/lib/offerDisplay.ts`: pokud DB nepošle `is_active_today` / `is_future`, dopočítá z `valid_from` / `valid_to` + `statusDate`. |
| **SQL** | **NEVIDÍM v repu** | View s `WHERE valid_to >= current_date` ani sloupce `is_*` v repu **není** — patří do definice `offers_visible` v DB. |

---

### 8. Filtrování + indexy

| Vrstva | Stav | Poznámka |
|--------|------|----------|
| **Kód** | **ANO** | Filtry `store_id`, `category`, vyhledávání přes `extracted_name` (`page.tsx`). |
| **SQL** | **ČÁSTEČNĚ** | Indexy v repu mimo jiné: `idx_offers_raw_import_id`, `idx_offers_raw_duplicate_candidate_key`, `idx_offers_raw_comparable_group_key`, `idx_offers_raw_product_family_key` (`sql/001`, `008`, `011`, `014`). **Chybí** explicitní indexy na `store_id`, `category`, `valid_from` v uvedených migracích — doporučeno doplnit v DB podle zátěže. |

---

### 9. Hledání

| Vrstva | Stav | Poznámka |
|--------|------|----------|
| **Kód** | **ANO (základ)** | `.ilike('extracted_name', '%…%')`. |
| **SQL** | **Mezera** | `search_text`, GIN/trigram fulltext v repu **nejsou**. |

---

## BLOK B — Datová kvalita

### 10. Parser chyby (`parse_status`, `parse_notes`)

| Vrstva | Stav |
|--------|------|
| **Repozitář** | **NEVIDÍM** — sloupce v migracích ani v `OFFERS_RAW_COLUMN_KEYS` typicky nejsou. |

---

### 11. Suspicious / review flag

| Vrstva | Stav | Poznámka |
|--------|------|----------|
| **SQL** | **ANO** | `sql/003_offers_raw_review_columns.sql` (review sloupce). |
| **Kód** | **ANO** | `computeReviewFields` / odvozená pole; tabulka zobrazuje `review_status`, `review_reason`. |
| **Mezera** | | `confidence_score` v repu **není**. |

---

## BLOK C — Normalizace a porovnávání

### 12–17. (normalizace názvu, značky, jednotky, multipack, cena, klíče…)

| Téma | Stav v repu |
|------|-------------|
| **normalized_name, canonical vrstva** | Migrace / komentáře `004`, `020`, logika v `computeOffersRawDerivedFields.ts`. |
| **display_name, brand_raw vs brand_normalized** | **Mezera** vůči „kompletnímu návrhu“ — v kódu je kanonizace částí, ne vždy samostatné sloupce `display_name`. |
| **Jednotky, multipack, unit_price** | `005`, `006`, `018`, `importOffers` + výpočty. |
| **duplicate_candidate_key, comparable_group_key, product_family_key** | `008`, `011`, `014` + výpočty. |
| **Alias tabulka** | **NEVIDÍM** v repu. |

*(Detailní mapování je v `docs/REVIZE_KROKY_1_24.md`.)*

---

## BLOK D — Nabídka vs podobnost

### 18–24. (dedupe, kategorie, skupiny, PL vs výrobce, rodiny, promo…)

| Téma | Stav v repu |
|------|-------------|
| **Dedupe** | View / SQL `009`, `010` (reporty duplicit), ne **UNIQUE** constraint na `duplicate_candidate_key` v základní tabulce. |
| **Kategorie / hierarchie** | Textové `category`, `subcategory` (`012`) — **žádná** tabulka kategorií s FK v repu. |
| **comparable_group_key** | Sloupec + index (`011`). |
| **brand_type** | `013` + UI badge. |
| **product_family_key, balení** | `014`, `005`. |
| **promo_type, loyalty ceny** | `015`, sloupce v importu. |
| **promo_note** | **Mezera** — v checklistu zmíněno, v `OFFERS_RAW_COLUMN_KEYS` typicky ne. |

---

## Shrnutí: co je ve Cursoru ověřitelné jako „splněno“

1. **Import:** nejdřív `imports`, pak řádky — **ANO** (`importOffers.ts`).
2. **Raw vs karanténa:** pravidla + `quarantine_reason` + `payload` — **ANO**.
3. **Rozsah datumů v importeru:** při obou datech — **ANO**; SQL CHECK — **doplň v DB**.
4. **Homepage / stav nabídky:** čtení z `offers_visible`, doplnění stavu z dat — **ANO** (kód).
5. **View `offers_visible`:** musí být **v Supabase** — DDL **není** v gitu.

## Co zůstává na Supabase / migrace (mimo „jen kód“)

- `CHECK` na datumy a názvy, `NOT NULL` podle tvé politiky.
- Indexy na `store_id`, `category`, `valid_from` / vyhledávání.
- Definice **`offers_visible`** (filtr prošlých, případně flagy).
- Volitelné: `parse_*`, hash řádků, fulltext, tabulka kategorií, unikátní dedupe, `promo_note`, přejmenování `payload` → `raw_payload`.

---

*Poslední aktualizace: generováno z struktury repozitáře `setrik`.*
