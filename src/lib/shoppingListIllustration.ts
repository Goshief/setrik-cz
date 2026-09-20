/**
 * Local images bundled with the app. They keep the shopping list visual
 * when Supabase is returning 402, without pretending to be an exact photo.
 * Every returned asset is labelled illustrative in the UI.
 */
export function shoppingListIllustration(
  name: string,
  category?: string | null,
): string {
  const text = `${name} ${category ?? ""}`
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();

  if (/\b(maslo|butter)\b/.test(text)) return "/product-types/butter.png";
  if (/\b(syr|cheese)\b/.test(text)) return "/product-types/cheese.png";
  if (/banan|jabl|hrusk|ovoce|zelenin|rajcat|okurk|brambor|cesnek|cibul|avokad|hrozn/.test(text))
    return "/category-images/produce.webp";
  if (/chleb|peciv|rohlik|housk|baget|toast|pekarn/.test(text))
    return "/category-images/bakery.webp";
  if (/mlek|jogurt|tvaroh|vejce|mlec|kefir|smetan/.test(text))
    return "/category-images/dairy.webp";
  if (/maso|ryb|kure|hovez|vepr|losos|tunak/.test(text))
    return "/category-images/meat-fish.webp";
  if (/mrazen|zmrzlin|nanuk/.test(text)) return "/category-images/frozen.svg";
  if (/persil|praci|prasek|avivaz|cistici|jar|myci|domacnost|drogerie/.test(text))
    return "/category-images/household.svg";
  if (/sampon|sprch|krem|kosmetik|zubni|deodorant/.test(text))
    return "/category-images/cosmetics.svg";
  if (/sunk|salám|salam|uzenin|lahudk/.test(text))
    return "/category-images/deli.webp";
  if (/voda|napoj|džus|dzus|cola|kava|caj|pivo|vino/.test(text))
    return "/category-images/drinks.svg";
  if (/testovin|ryze|olej|mouk|cukr|konzerv|potravin|kuchyn/.test(text))
    return "/category-images/pantry.webp";
  if (/hotov|pizza|polevk/.test(text)) return "/category-images/ready.svg";
  if (/detsk|miminko|plen/.test(text)) return "/category-images/baby.svg";
  if (/krmiv|mazlic|pes|kock/.test(text)) return "/category-images/pets.svg";
  return "/pwa-icon.svg";
}
