# E2E manuální test: Orion Studentská pečeť

Tento postup je pro **dev/staging**.
Neprováděj ho na produkci bez schválení.

## Cíl testu

Ověřit end-to-end flow:

1. položka bez `approved_image_key`
2. lookup kandidáta z Open Food Facts
3. uložení kandidáta do DB
4. zobrazení kandidáta v Letáky Admin
5. approve flow až do vytvoření interního `approved_image_key`
6. zobrazení obrázku v Šetříku
7. reject flow a ověření, že stejný kandidát se hned znovu nenabídne

## Předpoklady

- Letáky Admin běží na `http://localhost:3001`
- Šetřík běží na `http://localhost:3000`
- vyplněné env pro Supabase v `leaflet-review-app`:
  - `NEXT_PUBLIC_SUPABASE_URL`
  - `SUPABASE_SERVICE_ROLE_KEY`

## Volitelný seed/dev helper

V `parser/leaflet-review-app` je připraven skript:

```bash
npm run e2e:orion -- --find
```

Najde nejnovější položku „Orion Studentská pečeť“ v `offers_raw/offers_quarantine`.

Pro přípravu scénáře (reset + request + pipeline):

```bash
$env:E2E_ORION_ALLOW_WRITE=1
npm run e2e:orion -- --reset-approved --create-request --run-pipeline
```

Write operace jsou schválně chráněné env proměnnou `E2E_ORION_ALLOW_WRITE=1`.

## Manuální postup (klikání + ověření)

### 1) Připrav položku bez approved key

1. Otevři Letáky Admin: `http://localhost:3001/batches`
2. Otevři dávku, kde je produkt „Orion Studentská pečeť“.
3. V detailu položky ověř, že `approved_image_key` je prázdný.
   - pokud není, vynuluj ho (nebo použij seed skript výše).

### 2) Spusť lookup kandidáta

Možnost A (doporučeno): seed skript

```bash
npm run e2e:orion -- --run-pipeline
```

Možnost B: trigger přes běžný import flow (po commitu dávky se pipeline spouští sama).

### 3) Ověř uložení kandidáta do DB

V Supabase SQL editoru:

```sql
select
  id,
  batch_item_id,
  import_id,
  product_name,
  candidate_image_source,
  candidate_image_url,
  candidate_image_confidence,
  candidate_image_label,
  candidate_external_id,
  image_status,
  approved_image_key,
  approved_image_source,
  created_at
from public.product_type_generation_requests
where product_name ilike '%Orion%' and product_name ilike '%Students%'
order by created_at desc
limit 5;
```

Očekávání:

- `candidate_image_source = open_food_facts`
- `candidate_image_url` není null
- `image_status = suggested` (před approve)

### 4) Ověř zobrazení kandidáta v adminu

1. Otevři `http://localhost:3001/image-generation-requests`
2. Najdi request pro Orion.
3. Ověř v kartě:
   - blok `Externí kandidát (Open Food Facts)`
   - miniatura z `candidate_image_url`
   - metadata (source/confidence/label/external id)

### 5) Ověř approve flow

1. V Orion requestu nech zapnuté `propsat do položky v dávce` (pokud chceš ověřit i propagaci).
2. Klikni `Použít tento obrázek`.
3. Ověř SQL:

```sql
select
  id,
  product_name,
  image_status,
  approved_image_key,
  approved_image_source,
  resolved_image_key,
  candidate_image_url
from public.product_type_generation_requests
where product_name ilike '%Orion%' and product_name ilike '%Students%'
order by created_at desc
limit 3;
```

Očekávání po approve:

- `image_status = approved`
- `approved_image_source = open_food_facts`
- `approved_image_key` je interní key (např. `orion-studentska-pecet.jpg`), **ne externí URL**

Pokud bylo zapnuté propsání do dávky, ověř i batch tabulku:

```sql
select id, import_id, extracted_name, approved_image_key, image_review_status
from public.offers_raw
where extracted_name ilike '%Orion%' and extracted_name ilike '%Students%'
order by created_at desc
limit 5;
```

### 6) Ověř zobrazení v Šetříku

1. Otevři `http://localhost:3000`
2. Vyhledej „Orion Studentská pečeť“.
3. Očekávání:
   - po approve se karta zobrazí s obrázkem (z interního resolveru přes `approved_image_key`)
   - bez approve by karta ukazovala `Bez obrázku`

### 7) Ověř reject flow + anti-reoffer

1. V adminu na stejném Orion requestu klikni `Zamítnout návrh` (na fresh requestu nebo po resetu).
2. Ověř SQL:

```sql
select
  id,
  image_status,
  candidate_image_source,
  candidate_image_url,
  candidate_image_label,
  candidate_external_id,
  updated_at
from public.product_type_generation_requests
where product_name ilike '%Orion%' and product_name ilike '%Students%'
order by updated_at desc
limit 5;
```

Očekávání:

- `image_status = rejected`
- candidate metadata zůstávají vyplněné (nejsou smazané)

3. Spusť znovu pipeline (`npm run e2e:orion -- --run-pipeline`) a ověř, že:
   - nevznikne okamžitě nový stejný candidate request pro stejný item/import
   - v adminu se neobjeví nový duplicitní návrh bez explicitního resetu/nového triggeru

## Bezpečnost a rollback

- Pokud approve selže (download/upload), endpoint vrací chybu a request se nerozbije.
- Pro ruční návrat testovacího stavu můžeš v dev/staging znovu vynulovat `approved_image_key`
  na konkrétní položce (nebo použít seed skript s `--reset-approved`).

