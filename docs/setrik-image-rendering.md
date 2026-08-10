# Setrik Image Rendering

## Odkud se bere obrázek

Frontend Šetřík bere obrázek produktu pouze z `approved_image_key`.

- mapování do karty je v `src/lib/mapOfferToProductCard.ts`
- URL se skládá přes `getProductTypeImageUrl(imageKey)` v `src/lib/product-types.ts`
- `imageKey` je interní klíč v našem storage bucketu `product-types` (není to externí URL)

## Jak funguje fallback

- pokud `approved_image_key` existuje -> karta zobrazí obrázek
- pokud `approved_image_key` neexistuje -> `imageUrl = null` a UI zobrazí placeholder text `Bez obrázku`

To je záměrně jednoduché a stabilní chování bez závislosti na kandidátních datech.

## Proč frontend nepotřebuje znát Open Food Facts

Open Food Facts je backendový zdroj kandidáta v admin workflow.
Po schválení kandidáta backend stáhne obrázek do našeho storage a vytvoří interní `approved_image_key`.

Proto v koncovém Šetřík UI stačí znát jen:

- `approved_image_key` (interní reference na náš storage)

Frontend nemusí pracovat s:

- `candidate_image_url`
- `candidate_image_source`
- `candidate_image_confidence`
- dalšími candidate metadata

