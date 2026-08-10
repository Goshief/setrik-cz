import { computeBrandType, type BrandType } from "@/lib/computeBrandType";
import type { OfferRow } from "@/lib/offerDisplay";
import { extractTitleBeforeFirstDigit } from "@/lib/offerNamePackHints";

export type BrandConfidence = 0 | 0.5 | 1;

/** Pilos, K-Classic, Tesco own brand, … — rozšířitelné. */
const PRIVATE_LABEL_HINTS: Array<{ store: RegExp; brand: RegExp }> = [
  { store: /lidl/i, brand: /^pilos$/i },
  { store: /kaufland/i, brand: /^k-/i },
  { store: /tesco/i, brand: /^tesco/i },
  { store: /penny/i, brand: /^penny$/i },
  { store: /norma/i, brand: /^norma$/i },
  { store: /aldi/i, brand: /^(milsani|belmont)$/i },
];

function brandLike(offer: OfferRow): string {
  const b = offer.brand;
  if (b != null && String(b).trim() !== "") return String(b).trim();
  return extractTitleBeforeFirstDigit(offer.extracted_name) ?? "";
}

export function inferBrandTypeDeterministic(offer: OfferRow): BrandType | null {
  const fromDb = offer.brand_type;
  if (fromDb != null && String(fromDb).trim() !== "") {
    const s = String(fromDb).trim().toLowerCase();
    if (s === "private_label" || s === "manufacturer") return s as BrandType;
  }

  const store = String(offer.store_id ?? "");
  const brand = brandLike(offer);
  if (!brand) return null;

  for (const { store: sr, brand: br } of PRIVATE_LABEL_HINTS) {
    if (sr.test(store) && br.test(brand)) return "private_label";
  }

  return computeBrandType(offer.store_id, brand);
}

/**
 * 1 = z DB nebo jasná pravidla; 0.5 = heuristika z názvu; 0 = nejisté.
 */
export function inferBrandConfidence(offer: OfferRow): BrandConfidence {
  if (offer.brand_type != null && String(offer.brand_type).trim() !== "") {
    return 1;
  }
  const t = inferBrandTypeDeterministic(offer);
  if (t != null) return 0.5;
  return 0;
}

/** Pro user-facing doporučení — při nízké jistotě neposílat brand tvrzení. */
export function isBrandSafeForPublicCopy(confidence: BrandConfidence): boolean {
  return confidence >= 0.5;
}
