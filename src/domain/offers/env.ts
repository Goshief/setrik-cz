/**
 * Režim publikace do uživatelského feedu.
 * - strict: jen explicitně publikované řádky (published / approved).
 * - legacy: blokuje jen QA „blokované“ stavy; null review_status prochází (starší data).
 */
export type OfferPipelineMode = "strict" | "legacy";

export function getOfferPipelineMode(): OfferPipelineMode {
  const v = String(
    process.env.NEXT_PUBLIC_OFFERS_PIPELINE_MODE ?? "",
  ).toLowerCase();
  if (v === "strict") return "strict";
  return "legacy";
}
