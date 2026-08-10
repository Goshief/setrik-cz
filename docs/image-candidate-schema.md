# Image candidate schema (minimal extension)

Tento dokument popisuje čistě datový model pro externí kandidátní obrázek produktu (bez napojení na Open Food Facts).

## Které tabulky se změnily

Změněna tabulka:

- `public.product_type_generation_requests`

Migrace:

- `parser/leaflet-review-app/supabase/migrations/20260327090000_product_type_generation_requests_candidate_fields.sql`

## Proč právě tato tabulka

`product_type_generation_requests` je už dnes centrální fronta pro image workflow (`pending/processing/done/error`) mezi adminem a backendem.  
Kandidátní externí metadata proto dávají největší smysl právě zde:

- neváže to schema na konkrétní provider,
- data se drží u requestu, kde vzniká operátorské rozhodnutí,
- lze později snadno přidat další zdroje kandidátů bez zásahu do jádra importních tabulek.

## Přidané sloupce a význam

- `candidate_image_source` (`text`)  
  Zdroj kandidáta (např. `open_food_facts`, `manual`, `other_provider`).

- `candidate_image_url` (`text`)  
  URL kandidátního obrázku od externího zdroje.

- `candidate_image_confidence` (`numeric(6,5)`)  
  Důvěra kandidáta (0..1), pokud ji provider vrací.

- `candidate_image_label` (`text`)  
  Čitelný label kandidáta (název produktu/varianty z provideru).

- `candidate_external_id` (`text`)  
  Externí identifikátor (např. OFF product id / code).

- `candidate_image_meta_json` (`jsonb`, default `{}`)  
  Rozšiřitelná metadata kandidáta (provider payload, audit, doplňkové atributy).

- `image_status` (`text`, default `none`, check constraint)  
  Stav kandidátního obrázku v doméně schvalování:
  - `none`
  - `suggested`
  - `approved`
  - `rejected`

## Poznámky k modelu

- Nový `image_status` je oddělený od lifecycle requestu (`status`), který dál reprezentuje procesní stav fronty (`pending/processing/done/error`).
- V backend typech byl model rozšířen v:
  - `parser/leaflet-review-app/lib/product-types/generation-request-route-logic.ts`
  - `parser/leaflet-review-app/components/product-types/generation-requests-panel.tsx` (UI typ `RequestRow`)

