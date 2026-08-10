# Revize kroků 1–24 vs. aplikace a DB (repo `setrik`)

**Datum:** generováno z kódu v repozitáři (ne z živé DB).  
**Upozornění:** Skutečný stav `public.offers_raw` / `public.offers_visible` v Supabase ověř v SQL Editoru (`information_schema.columns`), pokud se liší od migrací ve složce `sql/`.

**Definice kroků 1–24** (mapování na migrace + UI; v projektu není samostatný soubor „krok 1–24“):

| krok | název (shrnutí) |
|------|------------------|
| 1 | Tabulka `imports` |
| 2 | `offers_raw.import_id` → `imports` |
| 3 | `offers_quarantine` + `quarantine_reason` |
| 4 | `review_status`, `review_reason` na `offers_raw` |
| 5 | `normalized_name` |
| 6 | `unit_base`, `unit_base_qty` |
| 7 | `unit_price_value`, `unit_price_unit` |
| 8 | View `offers_visible` (definice mimo repo) |
| 9 | `duplicate_candidate_key` |
| 10 | View `offers_duplicate_report` |
| 11 | View `offers_duplicate_between_imports` |
| 12 | `comparable_group_key` |
| 13 | `subcategory` |
| 14 | `brand_type` (výpočet) |
| 15 | `product_family_key` |
| 16 | `promo_type` |
| 17 | `pipeline_version`, `pipeline_note` |
| 18 | Homepage: dotaz na `offers_visible` |
| 19 | Filtry: `search`, `store_id`, `category` |
| 20 | Tabulka nabídek + jednotková cena pod hlavní cenou |
| 21 | Sloupec „Typ značky“ + badge (`brand_type`) |
| 22 | Admin `/admin/duplicate-report` |
| 23 | Admin `/admin/duplicate-between-imports` |
| 24 | API `POST /api/import` |

---

## 1) Sloupce `public.offers_raw` (očekávané z migrací `sql/001`–`016` + import)

**Z migrací explicitně přidané / dokumentované:**

| Sloupec | Migrace / zdroj |
|---------|-----------------|
| `import_id` | `001` |
| `review_status`, `review_reason` | `003` |
| `normalized_name` | `004` |
| `unit_base`, `unit_base_qty` | `005` |
| `unit_price_value`, `unit_price_unit` | `006` |
| `duplicate_candidate_key` | `008` |
| `comparable_group_key` | `011` |
| `subcategory` | `012` |
| `brand_type` | `013` |
| `product_family_key` | `014` |
| `promo_type` | `015` |
| `pipeline_version`, `pipeline_note` | `016` |

**Základní tabulka `offers_raw`** v repu není jako `CREATE TABLE` – předpokládá se existující schéma s poli používanými importem (`src/lib/importOffers.ts` → `OFFERS_RAW_COLUMN_KEYS`), např. `store_id`, `extracted_name`, `price_total`, `currency`, `valid_from`, `valid_to`, `pack_*`, `brand`, `category`, `price_after_sale`, `has_loyalty_card_price`, atd.

**Audit pole** (`pipeline_*`) se do insertu posílají z kódu, ale **nejsou** v `OFFERS_RAW_COLUMN_KEYS` (JSON import je nepřepíše).

---

## 2) Sloupce `public.offers_visible`

V repozitáři **není** DDL view – očekává se, že view vrací nejméně sloupce z `src/app/page.tsx` → `OFFERS_VISIBLE_COLUMN_LIST` plus typicky výpočty `is_active_today`, `is_future` (viz `sql/002_offers_visible_expected_columns.md`).

**Aby UI mělo všechny importované „nové“ sloupce**, view musí buď dělat `SELECT *` z `offers_raw` (s `WHERE` pro neprošlé nabídky), nebo explicitně uvést i:  
`subcategory`, `product_family_key`, `promo_type`, `pipeline_version`, `pipeline_note`, případně `duplicate_candidate_key`, pokud je chceš na homepage.

---

## 3) Které nové sloupce frontend načítá (`offers_visible` select)

Načítané (s fallbackem bez `comparable_group_key` / `brand_type`, pokud view chybí):

- `id`, `store_id`, `extracted_name`, `normalized_name`, `comparable_group_key` (volitelně), `price_total`, `brand`, `brand_type` (volitelně), `category`, `pack_qty`, `pack_unit`, `pack_unit_qty`, `unit_base`, `unit_base_qty`, `valid_from`, `valid_to`, `is_active_today`, `is_future`, `unit_price_value`, `unit_price_unit`, `review_status`, `review_reason`

**Nenačítá** (přestože je import plní do `offers_raw`):

- `subcategory`, `product_family_key`, `promo_type`, `pipeline_version`, `pipeline_note`, `duplicate_candidate_key`, `source_type`, `currency`, …

---

## 4) Které sloupce frontend opravdu vykresluje (`OffersTable.tsx`)

| Zobrazeno | Poznámka |
|-----------|----------|
| `is_active_today`, `is_future` | badge Stav |
| `store_id` | |
| `extracted_name` | |
| `category` | |
| `review_status`, `review_reason` | |
| `price_total`, `unit_price_*` | pod sebou |
| `brand` | |
| `brand_type` | „Typ značky“ + badge |
| `pack_qty`, `pack_unit`, `pack_unit_qty` | |
| `valid_from`, `valid_to` | |

**Načteno, ale v tabulce nevykresleno:** `normalized_name`, `comparable_group_key`, `unit_base`, `unit_base_qty` (částečně přes jednotkovou cenu).

---

## 5) Admin / debug pohledy

| Route | Zdroj dat |
|-------|-----------|
| `/admin/duplicate-report` | `offers_duplicate_report` |
| `/admin/duplicate-between-imports` | `offers_duplicate_between_imports` |

---

## 6) Tabulka stavu kroků 1–24

| krok | název | DB status (repo) | UI status | poznámka | další akce |
|------|--------|------------------|-----------|----------|------------|
| 1 | `imports` | Migrace `001` | Nepřímé (import vytváří řádek) | — | Ověř v Supabase |
| 2 | `import_id` | `001` | Nezobrazeno | Sloupec v insertu | Volitelně zobrazit / debug |
| 3 | Karanténa + `quarantine_reason` | `001` + `002` | Ne | Pouze insert z importu | — |
| 4 | Review sloupce | `003` | Ano (tabulka) | — | — |
| 5 | `normalized_name` | `004` | Načteno, ne UI | Použito v pipeline | Sloupec v tabulce nebo skrýt z selectu |
| 6 | `unit_base` / qty | `005` | Částečně | Jednotková cena | Volitelně sloupce jednotky |
| 7 | Jednotková cena | `006` | Ano (pod cenou) | — | — |
| 8 | `offers_visible` | Mimo repo | Ano | Musí vracet sloupce z bodu 3 | Udržovat view v sync s `page.tsx` |
| 9 | `duplicate_candidate_key` | `008` | Admin + ne homepage | Duplicity v admin view | — |
| 10 | View `offers_duplicate_report` | `009` | Admin | — | GRANT SELECT |
| 11 | View `offers_duplicate_between_imports` | `010` | Admin | — | GRANT SELECT |
| 12 | `comparable_group_key` | `011` | Načteno (fallback), ne UI | — | Sloupec / skrýt z query |
| 13 | `subcategory` | `012` | Ne | Není v selectu | Přidat do view + select + UI |
| 14 | `brand_type` | `013` + výpočet | Ano | Badge + fallback | Ověř sloupec ve view |
| 15 | `product_family_key` | `014` | Ne | Není v selectu | Přidat do view + select + UI |
| 16 | `promo_type` | `015` | Ne | Není v selectu | Přidat do view + select + UI |
| 17 | Pipeline audit | `016` | Ne | Není v selectu | Audit jen DB / přidat do admin |
| 18 | Homepage query | — | Ano | `fetchOffers` | Rozšířit select dle potřeby |
| 19 | Filtry | — | Ano | Jen search, store, category | Filtry subcategory / promo_type |
| 20 | Tabulka + unit price | — | Ano | — | — |
| 21 | Typ značky | — | Ano | Závislé na view | — |
| 22 | Duplicate report | View `009` | Ano | — | — |
| 23 | Duplicate mezi importy | View `010` | Ano | — | — |
| 24 | API import | — | Ano | `POST` | — |

**Legenda DB status:** „Migrace“ = soubor ve `sql/` existuje; skutečná DB musí být nasazená ručně.

---

## Seznam: chybějící sloupce ve view `offers_visible` (vs. plná data v `offers_raw`)

Pokud view není `SELECT *` z `offers_raw`, typicky **doplň** do definice view:

- `subcategory`
- `product_family_key`
- `promo_type`
- `pipeline_version`
- `pipeline_note`
- (volitelně) `duplicate_candidate_key`, `comparable_group_key`, `normalized_name` už používá frontend select

---

## Seznam: chybějící pole ve frontend query (`page.tsx` → `OFFERS_VISIBLE_COLUMN_LIST`)

Oproti tomu, co import ukládá a může být užitečné v UI:

- `subcategory`
- `product_family_key`
- `promo_type`
- `pipeline_version`
- `pipeline_note`
- `duplicate_candidate_key` (pokud má být na hlavní stránce)

Po přidání rozšíř `OfferRow` v `offerDisplay.ts` a případně `fetchOffers` fallback (jako u `brand_type` / `comparable_group_key`).

---

## Seznam: chybějící sloupce / badge / filtry v UI

| Typ | Chybí |
|-----|--------|
| Sloupce tabulky | `subcategory`, `product_family_key`, `promo_type`, pipeline pole, `normalized_name` (pokud má být vidět), `duplicate_candidate_key` |
| Badge | žádné pro `promo_type` (loyalty / sale / standard) |
| Filtry GET | pouze `search`, `store_id`, `category` — chybí např. `subcategory`, `brand_type`, `promo_type` |

---

## Rychlá SQL kontrola ve Supabase

```sql
-- offers_raw
select column_name, data_type
from information_schema.columns
where table_schema = 'public' and table_name = 'offers_raw'
order by ordinal_position;

-- offers_visible (view má „table_type“ = VIEW v některých katalozích; sloupce přes view):
select column_name, data_type
from information_schema.columns
where table_schema = 'public' and table_name = 'offers_visible'
order by ordinal_position;
```

---

*Konec dokumentu.*
