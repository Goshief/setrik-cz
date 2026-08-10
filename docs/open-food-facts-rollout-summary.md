# Open Food Facts rollout summary

## Co bylo implementováno

- Izolovaný OFF client a service vrstva:
  - `parser/leaflet-review-app/lib/product-types/open-food-facts-client.ts`
  - `parser/leaflet-review-app/lib/product-types/open-food-facts-service.ts`
- Candidate pipeline po import/commit flow:
  - `parser/leaflet-review-app/lib/product-types/image-candidate-pipeline.ts`
  - trigger v `parser/leaflet-review-app/app/api/commit/route.ts`
- Admin UI pro kandidáta:
  - metadata + preview + akce approve/reject v `generation-requests-panel`
- Approve flow bez hotlinku:
  - backend stáhne externí obrázek, validuje ho, uloží do vlastního storage
  - vytvoří interní `approved_image_key`
  - zapíše `approved_image_source = open_food_facts`
- Reject flow:
  - nastaví `image_status = rejected`
  - zachová candidate metadata pro audit
  - pipeline stejný kandidát automaticky znovu nenabízí
- Šetřík frontend:
  - render obrázku jen z `approved_image_key`
  - bez approved key zobrazuje placeholder `Bez obrázku`

## Výsledný end-to-end flow

1. Import/commit v Letáky Admin vytvoří nebo aktualizuje položky (`offers_raw` / `offers_quarantine`).
2. OFF pipeline najde kandidáta (pokud není `approved_image_key`) a založí request v `product_type_generation_requests` s `image_status = suggested`.
3. Admin v `Požadavky na obrázky` vidí kandidáta (preview + metadata).
4. `Použít tento obrázek`:
   - download externího obrázku
   - validace image content-type
   - upload do bucketu `product-types`
   - zápis `approved_image_key`, `approved_image_source`, `image_status = approved`
   - volitelně propsání `approved_image_key` do batch itemu
5. Šetřík načte `approved_image_key` a zobrazí obrázek přes interní resolver.

## Známé limity

- EAN není zatím standardně přenášen do candidate pipeline pro batch rows (primárně běží název+značka).
- OFF lookup je best-effort; při výpadku OFF nebo síťové chybě se flow neruší, kandidát se jen nevytvoří.
- Schéma může mít mezi prostředími drift; část logiky má fallbacky, ale je vhodné průběžně sjednocovat migrace.
- V některých dev prostředích chybí env pro service-role; bez nich nejde server-side approve/pipeline běh.

## Fáze 2 (návrhy)

- Auto-approve při vysoké confidence (např. přesný EAN + validní image) s feature flagem.
- Deduplikace kandidátů přes hash obsahu obrázku a/nebo canonical external ID.
- Explicitní admin akce „Reset candidate“ pro řízené znovuspuštění OFF lookupu.
- Rate limiting / batch throttling OFF volání pro velké importy.
- Lepší observability (metriky: hit-rate, approve-rate, reject-rate, error buckets).

