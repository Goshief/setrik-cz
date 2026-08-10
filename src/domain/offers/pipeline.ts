import type { OfferRow } from "@/lib/offerDisplay";
import type { OfferPipelineMode } from "./env";

/** Interní pipeline — cílový stav před zobrazením v aplikaci. */
export type PipelineStage = "raw" | "normalized" | "validated" | "published";

/** Stavy, které nesmí do user-facing feedu, dokud nejsou schválené. */
export const QA_BLOCKED_REVIEW_STATUSES = new Set([
  "review",
  "missing_packaging",
  "suspicious_future_price",
  "promo_too_aggressive",
]);

export const PUBLISHABLE_REVIEW_STATUSES = new Set([
  "published",
  "approved",
  "live",
]);

function normStatus(s: string | null | undefined): string {
  return String(s ?? "")
    .trim()
    .toLowerCase();
}

export function isQaBlockedReviewStatus(reviewStatus: string | null | undefined): boolean {
  return QA_BLOCKED_REVIEW_STATUSES.has(normStatus(reviewStatus));
}

/**
 * Je řádek připravený pro veřejný feed?
 * - strict: jen explicitně publikované
 * - legacy: vše kromě QA blokace (null review_status prochází)
 */
export function isPublishedForUserFacing(
  offer: OfferRow,
  pipelineMode: OfferPipelineMode,
): boolean {
  const rs = normStatus(offer.review_status);
  if (isQaBlockedReviewStatus(rs)) return false;
  if (pipelineMode === "strict") {
    if (rs === "") return false;
    return PUBLISHABLE_REVIEW_STATUSES.has(rs);
  }
  return true;
}

export function inferPipelineStage(offer: OfferRow): PipelineStage {
  if (isQaBlockedReviewStatus(offer.review_status)) return "validated";
  const rs = normStatus(offer.review_status);
  if (PUBLISHABLE_REVIEW_STATUSES.has(rs)) return "published";
  if (rs === "normalized") return "normalized";
  if (rs === "validated") return "validated";
  return "raw";
}
