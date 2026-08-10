# View `public.offers_visible`

Frontend očekává, že view vrací (minimálně) sloupce použité na homepage:

- `id`
- `store_id`
- `extracted_name`
- `comparable_group_key` (volitelné; `normalized_name|unit_base` z `offers_raw`)
- `brand_type` (`private_label` | `manufacturer` | null – z `offers_raw`)
- `price_total`, `brand`, `category`
- **`price_standard`** (doporučeno pro přehled) — cena před slevou; pokud ve view chybí, na `/prehled` se neukáže sleva ani úspora z rozdílu cen
- `pack_qty`, `pack_unit`, `pack_unit_qty`
- `multipack_count` (volitelné; CSV / fallback množství)
- `unit_base`, `unit_base_qty` (pro fallback jednotky / výpočty)
- `valid_from`, `valid_to`
- `is_active_today` (boolean) – badge „aktivní“
- `is_future` (boolean) – badge „budoucí“

View má **nevracet** prošlé nabídky (to řeší SQL view, ne frontend).

RLS: čtení z view musí povolit stejnou roli jako u aplikace (`anon` / `authenticated`).

## Doplnění v tabulce (když je v DB NULL)

Aplikace zobrazí:

- **Značka** — `brand`, jinak text **před první číslicí** v `extracted_name` (např. „Pivo lager“ z „Pivo lager 6×500 ml“).
- **Typ značky** — `brand_type`, jinak `computeBrandType(store_id, brand)`; když `brand` chybí, použije se úsek názvu před první číslicí (stejně jako u Značky).
- **Jednotka** — `pack_unit`, jinak `unit_base`, jinak **heuristika z názvu** (`6×500 ml` → ml, `320 g` → g) — viz `src/lib/offerNamePackHints.ts`.
- **Množství balení** — DB sloupce, pak název (např. `6` z `6×500 ml`, `8` z `8 rolí`).
- **Množství jednotky** — DB sloupce, pak název (např. `500` z `6×500 ml`, `320` z `320 g`).

## Filtr „typ značky“ (`?brand_type=`)

Filtr běží v **SQL** podle sloupce `brand_type` ve view. Řádky s **NULL** v `brand_type` se při filtru „Výrobce“ / „Private label” **nemusí** vypsat (v tabulce přitom můžou výrobce ukazovat díky odhadu výše). Trvalé řešení: doplnit `brand_type` v `offers_raw` (backfill) nebo počítat ve view.
