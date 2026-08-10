# Audit: Flow obrázků mezi Leaflet Admin a Šetřík

Tento report mapuje aktuální (reálný) tok image dat napříč:

- `parser/leaflet-review-app` (admin + backend)
- `setrik/src/*` (frontend aplikace Šetřík)

Bez návrhu refaktoru; pouze současný stav a doporučené místo zásahu pro Open Food Facts.

## Současný flow

Požadavek vzniká v UI dávky:

- `parser/leaflet-review-app/components/batches/batch-items-table-editor.tsx`
  - funkce `onRequestImageGeneration(...)`
  - `POST /api/generation-request`
  - payload: `batchItemId`, `importId`, `sourceTable`, `productName`, `candidateImageKey`, `source`

Serverové uložení:

- `parser/leaflet-review-app/app/api/generation-request/route.ts` (`POST`)
- `parser/leaflet-review-app/lib/product-types/generation-request-route-logic.ts`
  - `parseGenerationRequestBody`
  - `createOrReuseGenerationRequest`

### Kde se ukládá a čte `approved_image_key`

Ukládání:

- Přímá editace batch itemu:
  - `PATCH /api/batches/item`
  - `parser/leaflet-review-app/app/api/batches/item/route.ts`
  - `parser/leaflet-review-app/lib/batches/item-update-route-logic.ts`
- Z fronty požadavků při `status = done` a `applyToBatchItem = true`:
  - `parser/leaflet-review-app/lib/product-types/generation-request-route-logic.ts`
  - v `updateGenerationRequestLifecycle(...)` se zapisuje:
    - `approved_image_key = resolvedImageKey`
    - `image_review_status = "manual_override"`

Čtení:

- Leaflet detail dávky: `loadPortedItemsForImport(...).select("*")`
  - `parser/leaflet-review-app/lib/batches/load-ported-items.ts`
  - render v `parser/leaflet-review-app/components/batches/batch-items-table-editor.tsx`
- Šetřík karta nabídky:
  - `setrik/src/lib/mapOfferToProductCard.ts`
  - priorita: `approved_image_key ?? suggested_image_key ?? inferProductTypeImageKey(...)`

## Tabulky a modely

Primární tabulky:

- `offers_raw`
- `offers_quarantine`
- `product_type_generation_requests`
- `imports` (vazba přes `import_id`)

Migrace request fronty:

- `parser/leaflet-review-app/supabase/migrations/20260326195000_product_type_generation_requests.sql`
- `parser/leaflet-review-app/supabase/migrations/20260326203000_product_type_generation_requests_lifecycle.sql`

Poznámka:

- V části nasazení existuje drift schématu (ověřeno v runtime): `offers_raw` nemusí mít `approved_image_key`.
- Proto je v Šetříku dočasný bridge z request tabulky:
  - `setrik/src/lib/fetchOffersVisible.ts` (`overlayResolvedImageKeys`)

## Endpointy a služby

### Jaký endpoint/service vrací obrázek do frontendové aplikace Šetřík

Není dedikovaný backend endpoint typu `/api/image/...`.

Aktuální model:

- Šetřík si skládá public URL klientsky přes Supabase SDK:
  - `setrik/src/lib/product-types.ts`
  - `getProductTypeImageUrl(imageKey)`
  - bucket: `product-types`

Použití ve frontendu:

- `setrik/src/lib/mapOfferToProductCard.ts` -> `imageUrl`
- `setrik/src/components/prehled/ProductCard.tsx` -> `<img src={imageUrl}>`

## Admin UI

### Kde admin ukládá stav `pending / processing / done / error`

Stav se ukládá v tabulce `product_type_generation_requests.status`.

Flow:

- UI: `parser/leaflet-review-app/components/product-types/generation-requests-panel.tsx`
  - `PATCH /api/generation-request`
- API route:
  - `parser/leaflet-review-app/app/api/generation-request/route.ts` (`PATCH`)
- Logika:
  - `parser/leaflet-review-app/lib/product-types/generation-request-route-logic.ts`
  - `updateGenerationRequestLifecycle(...)`
  - validace přechodů přes `VALID_TRANSITIONS`

### Kde se dnes nahrává soubor a jak vzniká `image_key`

Nahrání souboru (2 místa):

- `parser/leaflet-review-app/components/batches/batch-items-table-editor.tsx`
- `parser/leaflet-review-app/components/product-types/generation-requests-panel.tsx`

Implementace uploadu:

- `parser/leaflet-review-app/lib/product-types.ts`
  - `uploadProductTypeImage(file)`
  - sanitizace názvu -> `fileName`
  - upload do bucketu `product-types` (`upsert: true`)
  - vrací `fileName` jako `image_key`

### Jak vypadá datový model requestu na obrázek

Model (TS):

- `GenerationRequestBody`
  - `batchItemId`, `importId`, `sourceTable`, `productName`, `candidateImageKey`, `source`
- `GenerationRequestUpdateBody`
  - `id`, `status`, `resolvedImageKey`, `errorNote`, `applyToBatchItem`

Persistovaný model (`product_type_generation_requests`):

- `id`
- `batch_item_id`
- `import_id`
- `source_table` (`offers_raw | offers_quarantine`)
- `product_name`
- `candidate_image_key`
- `source` (default `leaflet-review-app`)
- `status` (`pending | processing | done | error`)
- `resolved_image_key`
- `error_note`
- `created_at`, `updated_at`

## Doporučené místo integrace

### Nejlepší místo zásahu pro nový zdroj „Open Food Facts candidate image“

Doporučené místo: server-side při vytváření requestu (centrálně), ne jen v UI.

Nejvhodnější body:

1. `parser/leaflet-review-app/lib/product-types/generation-request-route-logic.ts`
   - rozšířit `createOrReuseGenerationRequest(...)`
   - před insert provést lookup OFF kandidáta podle `product_name` (+ brand/category, pokud jsou dostupné)
2. `parser/leaflet-review-app/app/api/generation-request/route.ts`
   - orchestrace / volání OFF service
3. Nový modul např.:
   - `parser/leaflet-review-app/lib/product-types/open-food-facts.ts`
   - čistá integrace (HTTP, mapování výsledků, timeout, retry, telemetry)

Proč zde:

- jedno místo pro všechny klienty (batch table i generation panel),
- konzistentní ukládání kandidáta do fronty,
- jednodušší audit/logging než ve frontend-only implementaci.

---

## Relevance map (souhrn souborů)

Leaflet Admin/backend:

- `app/api/generation-request/route.ts`
- `lib/product-types/generation-request-route-logic.ts`
- `components/product-types/generation-requests-panel.tsx`
- `components/batches/batch-items-table-editor.tsx`
- `app/api/batches/item/route.ts`
- `lib/batches/item-update-route-logic.ts`
- `lib/product-types.ts`
- `lib/product-types/image-keys.ts`
- `lib/batches/load-ported-items.ts`
- `supabase/migrations/20260326195000_product_type_generation_requests.sql`
- `supabase/migrations/20260326203000_product_type_generation_requests_lifecycle.sql`

Šetřík:

- `src/lib/fetchOffersVisible.ts`
- `src/lib/mapOfferToProductCard.ts`
- `src/lib/product-types.ts`
- `src/lib/offerDisplay.ts`
