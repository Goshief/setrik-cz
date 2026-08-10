# Obrázky produktů ve Šetříku („Bez obrázku“)

## Tok dat

1. Nabídky se načítají z `offers_raw` (viz `src/lib/fetchOffersVisible.ts` — `select("*")`).
2. Pro kartu přehledu se volá `mapOfferRowToProductCard` (`src/lib/mapOfferToProductCard.ts`).
3. **Image key:** pouze `approved_image_key` (řádek s `imageKey`).
4. **URL:** pokud je `imageKey` vyplněný → `getProductTypeImageUrl(imageKey)` (`src/lib/product-types.ts`) — veřejná URL Supabase Storage bucket **`product-types`** (soubor typu `klíč.png` pro klíč bez přípony).
5. **UI:** `ProductCard` (`src/components/prehled/ProductCard.tsx`) — pokud `imageUrl` je `null`, zobrazí se stav **„Bez obrázku“**.

## Kdy je „Bez obrázku“ správně

Je-li u řádku v `offers_raw` `approved_image_key` prázdný (null / prázdný řetězec), `imageUrl` zůstane `null` — karta nemá co vykreslit. Nejde o chybu komponenty, ale o **chybějící schválený klíč v DB**.

## Co ověřit

- V Supabase u konkrétních řádků: `approved_image_key`.
- Že Letáky Admin / import zapisuje do **stejné** databáze a **stejných** řádků `offers_raw`, které Šetřík čte.
- Že v bucketu `product-types` existuje soubor odpovídající klíči (např. `butter.png` pro `butter`).

## Související soubory

| Soubor | Role |
|--------|------|
| `src/lib/mapOfferToProductCard.ts` | výběr klíče → `imageUrl` |
| `src/lib/product-types.ts` | `getProductTypeImageUrl` |
| `src/components/prehled/ProductCard.tsx` | placeholder „Bez obrázku“ |
| `src/lib/offerDisplay.ts` | typ `OfferRow` (image sloupce) |
