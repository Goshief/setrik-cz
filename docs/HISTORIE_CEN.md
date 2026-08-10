# Historie cen (`offer_price_snapshots`)

## Co to dělá

1. **`sql/025_offer_price_snapshots.sql`** vytvoří tabulku `public.offer_price_snapshots` a trigger **po každém INSERTu** do `offers_raw` uloží řádek s cenou, `store_id`, `comparable_group_key` a vazbou na `offers_raw_id`.
2. **Backfill** v tom samém skriptu doplní snapshot pro už existující řádky v `offers_raw` (kde ještě snapshot není).

Údaje lze použít na **reporty / grafy** (např. dotaz přes `fetchOfferPriceStatsBatch.ts`). **Přehledové karty** (`/prehled`) už z historie nepočítají průměr — sleva je jen z **ceny před vs po** (viz níže).

## Agregace (pro případné reporty)

- Pokud má nabídka **`store_id` + `comparable_group_key`**, berou se snapshoty se stejným párem.
- Jinak jen **`offers_raw_id`**.

## Nasazení

Spusť celý `025_offer_price_snapshots.sql` v Supabase SQL Editoru jedním dotazem.

## Úspory na `/prehled` (aktuální logika)

- **`price_standard`** (před slevou) a **`price_total`** (po slevě) z `offers_visible` / `mapOfferToProductCard.ts`.
- **`hasSale`** = `price_standard` &gt; `price_total`. Bez toho se **neukáže** sleva (%) ani řádek „Před slevou“; úspory nahoře jsou 0 pro tyto položky.
- Viz `src/lib/savingsFromProductCard.ts` — součet jen u `hasSale`.

## Další rozšíření

- Graf v UI z `offer_price_snapshots` (`order by created_at`).
