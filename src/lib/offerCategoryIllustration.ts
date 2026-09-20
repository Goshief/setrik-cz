import type { OfferRow } from "@/lib/offerDisplay";

/** Category artwork is an illustration, never an exact image of a listed offer. */
export function offerCategoryIllustration(offer: Pick<OfferRow, "category" | "extracted_name">): string {
  const text = `${offer.category ?? ""} ${offer.extracted_name ?? ""}`.toLocaleLowerCase("cs-CZ");
  if (/mlék|másl|sýr|jogurt|tvaroh|smetan/.test(text)) return "/category-images/dairy.webp";
  if (/krkovic|kuřec|vepř|hověz|ryb|maso|stehenn|prsa chlazen/.test(text)) return "/category-images/meat-fish.webp";
  if (/chleb|chléb|pečiv|rohlík|baget|pekár/.test(text)) return "/category-images/bakery.webp";
  if (/uzenin|šunk|salám|lahůdk/.test(text)) return "/category-images/deli.webp";
  if (/mražen|pizz|zmrzlin/.test(text)) return "/category-images/frozen.svg";
  if (/džus|nápoj|cola|voda|limonád|pivo/.test(text)) return "/category-images/drinks.svg";
  if (/těstovin|penne|rýž|sušen|trvanliv|konzerv/.test(text)) return "/category-images/pantry.webp";
  if (/paprik|okurk|rajč|banán|jablk|ovoce|zelenin/.test(text)) return "/category-images/produce.webp";
  if (/drogeri|prací|čistic/.test(text)) return "/category-images/household.svg";
  return "/category-images/produce.webp";
}
