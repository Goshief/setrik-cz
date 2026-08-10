# OFF rollout checklist

## Pre-release checks

- [ ] `leaflet-review-app`: `npm run build` PASS.
- [ ] `setrik`: `npm run build` PASS.
- [ ] `setrik`: `npx tsc --noEmit` PASS.
- [ ] OFF testy v `leaflet-review-app` PASS:
  - [ ] `npm run test:open-food-facts-service`
  - [ ] `npm run test:image-candidate-pipeline`
  - [ ] `npm run test:generation-request-candidate-decision`
  - [ ] `npm run test:generation-requests-panel-view`
- [ ] Render regresní testy v `setrik` PASS:
  - [ ] `npm run test -- src/lib/mapOfferToProductCard.image.test.ts src/components/prehled/ProductCard.render.test.ts`
- [ ] Migrace dostupné/aplikované:
  - [ ] `20260327090000_product_type_generation_requests_candidate_fields.sql`
  - [ ] `20260327103000_product_type_generation_requests_approved_source.sql`
- [ ] Produkční env pro backend je validní:
  - [ ] `NEXT_PUBLIC_SUPABASE_URL`
  - [ ] `SUPABASE_SERVICE_ROLE_KEY`
- [ ] Bucket `product-types` má funkční read/write přes backend.

## Staging checks

- [ ] Projít postup v `docs/e2e-manual-test-orion.md`.
- [ ] Vznik kandidáta funguje (`image_status = suggested`) pro item bez `approved_image_key`.
- [ ] Admin karta zobrazuje candidate preview + metadata (source/confidence/label/external id).
- [ ] Approve flow uloží soubor do interního storage a nastaví:
  - [ ] `approved_image_key` (ne externí URL)
  - [ ] `approved_image_source = open_food_facts`
  - [ ] `image_status = approved`
- [ ] Volba "propsat do položky v dávce" skutečně zapíše `approved_image_key` i do batch itemu.
- [ ] Reject flow nastaví `image_status = rejected` a candidate metadata zůstávají v DB.
- [ ] Po rejectu se stejný kandidát okamžitě znovu nenabídne bez resetu/nového triggeru.
- [ ] Šetřík po approve zobrazí obrázek přes `approved_image_key`; bez approve zůstává placeholder.

## Production enablement steps

1. Nasadit release s existující implementací OFF candidate flow (bez nových feature změn).
2. Aplikovat/ověřit migrace ve správném pořadí.
3. Zkontrolovat env a přístup do bucketu `product-types`.
4. Provést řízený smoke test na omezeném vzorku (1-3 produkty).
5. Aktivně sledovat metriky dle `docs/off-first-day-monitoring.md`.
6. Po stabilizaci potvrdit limited rollout pro širší provoz.

## Rollback steps

1. Okamžitě zastavit OFF candidate trigger/pipeline (feature switch/operational toggle).
2. Ponechat aktivní stávající manuální workflow (upload + výběr key z katalogu).
3. Nepouštět destruktivní rollback dat; zachovat audit historii requestů.
4. V případě UI regresí dočasně skrýt candidate blok v adminu.
5. Vrátit se na poslední stabilní release a sepsat incident postmortem.

## Ready now

- OFF candidate flow je implementovaný end-to-end (suggested -> approve/reject -> Setrik render přes approved key).
- Buildy a relevantní testy jsou aktuálně zelené.
- Dokumentace pro rollout, limity a monitoring existuje.

## Blockers

- Žádný potvrzený technický blocker v aktuálním stavu repozitáře.

## Nice to have later

- Feature flag per prostředí pro jemnější řízení rolloutu.
- Auto-approve policy pouze pro high-confidence případy (např. exact EAN match).
- Rozšířený dashboard (approve/reject latency, confidence buckets, error heatmap).

