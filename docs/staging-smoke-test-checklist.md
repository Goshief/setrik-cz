# Staging smoke test checklist (OFF candidate image flow)

## Scope

Smoke test po posledních změnách OFF flow na reálných datech (ideálně produkt „Orion Studentská pečeť“).

## Krok 0: příkazy

V `parser/leaflet-review-app`:

```bash
npm run e2e:orion -- --find
```

Volitelné (reset + request + pipeline, write-safe guard):

```bash
$env:E2E_ORION_ALLOW_WRITE=1
npm run e2e:orion -- --reset-approved --create-request --run-pipeline
```

## Krok 1: candidate request pro položku bez approved key

### DB kontrola

```sql
select id, batch_item_id, import_id, product_name, image_status, approved_image_key, candidate_image_source, candidate_image_url
from public.product_type_generation_requests
where product_name ilike '%Orion%' and product_name ilike '%Students%'
order by created_at desc
limit 5;
```

### PASS

- existuje request s `image_status = suggested`
- `approved_image_key` je null
- `candidate_image_source = open_food_facts`
- `candidate_image_url` není null

### FAIL

- žádný candidate request nevznikl
- nebo `candidate_image_url` je null

## Krok 2: zobrazení kandidáta v adminu

### Otevřít

- `http://localhost:3001/image-generation-requests` (na staging použij staging URL adminu)

### PASS

- v kartě je blok `Externí kandidát (Open Food Facts)`
- viditelná miniatura
- metadata (source/confidence/label/external id)

### FAIL

- kandidát v UI chybí, přestože je v DB

## Krok 3: approve flow do interního storage

### Akce

- kliknout `Použít tento obrázek`
- (volitelně) ponechat zapnuté `propsat do položky v dávce`

### DB kontrola

```sql
select id, image_status, approved_image_key, approved_image_source, resolved_image_key, candidate_image_url
from public.product_type_generation_requests
where product_name ilike '%Orion%' and product_name ilike '%Students%'
order by updated_at desc
limit 5;
```

### PASS

- `image_status = approved`
- `approved_image_source = open_food_facts`
- `approved_image_key` vyplněn a **není externí URL**
- `resolved_image_key = approved_image_key`

### FAIL

- `approved_image_key` je null
- nebo je to externí URL

## Krok 4: propsání approved_image_key

### DB kontrola (tabulka položek)

```sql
select id, import_id, extracted_name, approved_image_key, image_review_status
from public.offers_raw
where extracted_name ilike '%Orion%' and extracted_name ilike '%Students%'
order by created_at desc
limit 10;
```

### PASS

- při zapnutém propsání je `offers_raw.approved_image_key` vyplněn

### FAIL

- request je approved, ale `offers_raw.approved_image_key` zůstává null

## Krok 5: zobrazení v Šetříku

### Otevřít

- `http://localhost:3000` (na staging použij staging URL Šetříku)
- vyhledat „Orion Studentská pečeť“

### PASS

- po approve je obrázek vidět
- bez approve by byl placeholder `Bez obrázku`

### FAIL

- po approve se stále zobrazuje placeholder

## Krok 6: reject flow + anti-reoffer

### Akce

- na fresh candidate requestu kliknout `Zamítnout návrh`
- znovu spustit pipeline (`npm run e2e:orion -- --run-pipeline`) nebo trigger commit flow

### DB kontrola

```sql
select id, image_status, candidate_image_source, candidate_image_url, candidate_image_label, candidate_external_id, updated_at
from public.product_type_generation_requests
where product_name ilike '%Orion%' and product_name ilike '%Students%'
order by updated_at desc
limit 10;
```

### PASS

- `image_status = rejected`
- candidate metadata zůstávají vyplněné
- nevzniká okamžitě nový duplicitní request pro stejný item/import bez explicitního resetu

### FAIL

- reject smaže metadata
- nebo pipeline hned vytvoří duplicitu stejného kandidáta

