import { parseOfferDateYmd, type OfferRow } from "@/lib/offerDisplay";
import {
  guardUserFacingOffer,
  hasValidDateRange,
  hasValidPrice,
  isOfferExpiredOnDate,
} from "./guards";
import { offerIdentityKey } from "./dedupe";
import { buildDedupeIdentityKey } from "./normalizeName";
import { isQaBlockedReviewStatus, inferPipelineStage } from "./pipeline";
import type { OfferPipelineMode } from "./env";

export type QaSeverity = "critical" | "warning" | "info";

export type QaIssueCode =
  | "expired"
  | "invalid_dates"
  | "invalid_price"
  | "qa_blocked_review"
  | "pipeline_not_published"
  | "duplicate_identity"
  | "near_duplicate";

export type QaIssue = {
  code: QaIssueCode;
  severity: QaSeverity;
  detail: string;
};

export function analyzeOfferRow(
  offer: OfferRow,
  todayYmd: string,
  pipelineMode: OfferPipelineMode,
): QaIssue[] {
  const issues: QaIssue[] = [];

  if (!hasValidDateRange(offer)) {
    issues.push({
      code: "invalid_dates",
      severity: "critical",
      detail: "Neplatný interval valid_from / valid_to",
    });
  }

  if (!hasValidPrice(offer)) {
    issues.push({
      code: "invalid_price",
      severity: "critical",
      detail: "Chybí nebo neplatná hlavní cena (price_total)",
    });
  }

  if (hasValidDateRange(offer) && isOfferExpiredOnDate(offer, todayYmd)) {
    issues.push({
      code: "expired",
      severity: "warning",
      detail: `Platnost skončila (do ${parseOfferDateYmd(offer.valid_to) ?? "?"})`,
    });
  }

  if (isQaBlockedReviewStatus(offer.review_status)) {
    issues.push({
      code: "qa_blocked_review",
      severity: "warning",
      detail: `QA stav: ${offer.review_status}`,
    });
  }

  const g = guardUserFacingOffer(offer, todayYmd, pipelineMode);
  if (!g.ok && g.reason === "pipeline_not_published") {
    issues.push({
      code: "pipeline_not_published",
      severity: "info",
      detail: `Není publikováno pro feed (režim ${pipelineMode}, stage ${inferPipelineStage(offer)})`,
    });
  }

  return issues;
}

export function findDuplicateGroups(offers: OfferRow[]): Map<string, OfferRow[]> {
  const m = new Map<string, OfferRow[]>();
  for (const o of offers) {
    const k = offerIdentityKey(o);
    const arr = m.get(k) ?? [];
    arr.push(o);
    m.set(k, arr);
  }
  return m;
}

export function nearDuplicatePairs(offers: OfferRow[]): Array<{
  a: OfferRow;
  b: OfferRow;
  reason: string;
}> {
  const out: Array<{ a: OfferRow; b: OfferRow; reason: string }> = [];
  const soft = new Map<string, OfferRow[]>();
  for (const o of offers) {
    const k = buildDedupeIdentityKey(o);
    const arr = soft.get(k) ?? [];
    arr.push(o);
    soft.set(k, arr);
  }
  for (const [, arr] of soft) {
    if (arr.length < 2) continue;
    for (let i = 0; i < arr.length; i++) {
      for (let j = i + 1; j < arr.length; j++) {
        const a = arr[i]!;
        const b = arr[j]!;
        if (offerIdentityKey(a) !== offerIdentityKey(b)) {
          out.push({
            a,
            b,
            reason:
              "Stejný produkt + obchod + platnost + promo, liší se cena nebo drobnost v názvu.",
          });
        }
      }
    }
  }
  return out;
}
