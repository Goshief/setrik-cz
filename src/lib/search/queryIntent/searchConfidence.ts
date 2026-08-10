import type { OfferRow } from "@/lib/offerDisplay";

/**
 * Search-layer confidence (BOD 71): OCR / QA signals must not dominate canonical truth rows.
 * Returns 0–100; callers degrade or tail-sort below ~40.
 */
export function searchConfidenceScore(offer: OfferRow): number {
  let score = 72;
  const rs = String(offer.review_status ?? "").toLowerCase();
  if (rs === "approved") score += 18;
  else if (rs.includes("pending") || rs.includes("draft")) score -= 12;
  else if (rs.includes("reject") || rs.includes("block")) score -= 45;

  const st = String(offer.source_type ?? "").toLowerCase();
  if (st.includes("ocr")) score -= 28;

  const pn = String(offer.pipeline_note ?? "").toLowerCase();
  if (pn.includes("ocr") || pn.includes("rescue")) score -= 18;

  const pb = offer.price_public_blocked;
  if (pb === true || pb === 1 || pb === "true") score -= 55;

  return Math.max(5, Math.min(100, score));
}

export function isLowConfidenceSearchOffer(offer: OfferRow): boolean {
  return searchConfidenceScore(offer) < 38;
}
