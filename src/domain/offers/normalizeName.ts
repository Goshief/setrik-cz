import type { OfferRow } from "@/lib/offerDisplay";
import { stripTrailingPackSizeFromName } from "@/lib/offerNamePackHints";

/**
 * Normalizace pro matching (ne pro zobrazení).
 * - diakritika → základní znaky (NFKD + strip marks)
 * - pomlčky a mezery
 * - desetinná čárka → tečka
 * - jednotky: l, ml, g, kg
 * - case lower
 */
export function normalizeProductNameForMatch(raw: string): string {
  let s = raw.normalize("NFKD").replace(/\p{M}/gu, "");
  s = s.toLowerCase();
  s = s.replace(/\bcoca\s+cola\b/gi, "coca-cola");
  s = s.replace(/,/g, ".");
  s = s.replace(/×/g, "x");
  s = s.replace(/[–—−]/g, "-");
  s = s.replace(/\s+/g, " ").trim();

  s = s.replace(/(\d)\s*([,.]?\d*)\s*(l|ml|g|kg)\b/gi, (_, a, b, u) => {
    const num = `${a}${b || ""}`.replace(",", ".");
    const unit = u.toLowerCase();
    return `${parseFloat(num) || a}${unit}`;
  });

  s = s.replace(/coca\s*-\s*cola/gi, "coca-cola");
  s = s.replace(/\bmaslo\b/g, "maslo");
  s = s.replace(/\bmáslo\b/g, "maslo");

  const tokens = s.split(" ").filter(Boolean);
  tokens.sort((a, b) => a.localeCompare(b, "cs"));
  return tokens.join(" ");
}

export function displayNameFromOffer(offer: OfferRow): string {
  const n = offer.extracted_name ?? offer.normalized_name;
  const raw = String(n ?? "").trim();
  if (!raw) return "Bez názvu";
  const stripped = stripTrailingPackSizeFromName(raw);
  return stripped ?? raw;
}

/** Kanonický klíč produktu pro deduplikaci / párování. */
export function canonicalProductKeyForOffer(offer: OfferRow): string {
  const base = offer.normalized_name?.trim()
    ? offer.normalized_name
    : displayNameFromOffer(offer);
  return normalizeProductNameForMatch(base);
}

/**
 * Měkčí klíč (bez ceny) — pro detekci „proč nejsou sloučené“ podobné řádky.
 */
export function buildDedupeIdentityKey(offer: OfferRow): string {
  const product = canonicalProductKeyForOffer(offer);
  const store = String(offer.store_id ?? "");
  const promo = String(offer.promo_type ?? "").trim().toLowerCase();
  const from = String(offer.valid_from ?? "");
  const to = String(offer.valid_to ?? "");
  return [product, store, promo, from, to].join("::");
}
