# Sloupec `imports` a import API — dvě varianty schématu

Šetřík teď podporuje **obojí**:

## A) Starší / dokumentační tvar (v repu `sql/001_…`)

- `imports`: sloupce **`source` (text)**, **`meta` (jsonb)**, typicky **`id` bigint**
- Insert z API: `POST /api/import` ukládá `source` + `meta`

## B) Tvůj tvar (UUID, `source_type`, …)

- `imports.id` **uuid**, **`source_type` NOT NULL**, `source_url`, `note`, `batch_no`
- Bez sloupců `source` / `meta`
- Aplikace při INSERTu nejdřív zkusí tvar A; při chybějících sloupcích použije **B**:
  - `source_type` ← z `meta.source_type` nebo výchozí `"leaflet"`
  - `source_url` ← z `meta.source_url`
  - `note` ← textové sloučení `source` + JSON `meta`

**Řazení „Poslední importů“:** podle **`created_at`** (u uuid je spolehlivější než řazení podle `id`).

## Karanténa (`offers_quarantine`)

- Pokud existuje sloupec **`payload` (jsonb)** — použije se.
- Jinak se celý produkt uloží do **`notes`** jako JSON řetězec + **`quarantine_reason`**.

## FK typy

- `offers_raw.import_id` a `offers_quarantine.import_id` musí být **stejný typ** jako `imports.id` (u tebe **uuid**).

## View `offers_visible`

- Aplikace ho čte pro homepage — musí být vytvořený v Supabase nad `offers_raw` (nebo jiným zdrojem), viz `sql/` a `docs/`.

### Řazení nabídek (homepage + CSV)

Query parametr **`sort`** (stejně na `/` i `GET /api/offers/export`):

| Hodnota       | Význam                                      |
|---------------|---------------------------------------------|
| `date_desc`   | **`valid_from` ↓**, pak `id` (výchozí)     |
| `date_asc`    | **`valid_from` ↑**, pak `id`               |
| `price_asc`   | **`price_total` ↑**, pak `id`              |
| `price_desc`  | **`price_total` ↓**, pak `id`            |

Ve view musí být sloupce **`valid_from`**, **`price_total`** a **`id`** (nebo se použije fallback — viz logy v konzoli / `fetchOffersVisible.ts`).

### Filtr typu značky (`brand_type`)

Query parametr **`brand_type`** (homepage + CSV):

| Hodnota           | Význam                                      |
|-------------------|---------------------------------------------|
| *(prázdné)*       | Všechny řádky                               |
| `private_label`   | Jen private label                           |
| `manufacturer`    | Jen výrobce                                 |
| `_null`           | Jen řádky s `brand_type IS NULL`            |

Ve view musí být sloupec **`brand_type`** (stejné hodnoty jako v tabulce / pipeline).
