import type { HomepageRankAudit, RankedHomepageOffer } from "@/lib/homepageRelevance";

export type SponsoredIntegrityDecision = "approved" | "downgraded" | "blocked";

/**
 * CTR / quality / truth guardrails outrank monetization (BOD 70).
 */
export function evaluateSponsoredIntegrity(entry: RankedHomepageOffer): SponsoredIntegrityDecision {
  const { audit } = entry;

  if (audit.pricePublicBlocked || audit.invariantRejected) return "blocked";
  if ((audit.priceAnomalyPenalty ?? 0) >= 45) return "blocked";
  if ((audit.aiRelevanceScore ?? 0) < 18) return "blocked";

  if ((audit.aiRelevanceScore ?? 0) < 32) return "downgraded";
  if ((audit.priceAnomalyPenalty ?? 0) >= 22) return "downgraded";
  if (audit.selfRankingSponsoredLeakageBlocked === true) return "downgraded";
  const conf = audit.selfRankingConfidence ?? 1;
  if (conf < 0.35) return "downgraded";

  return "approved";
}

/**
 * Documents truth-layer isolation: sponsored metadata must not alter cheapest/planner/watchlist/cart/export.
 * No-op in production; throws in dev if a code path incorrectly treats sponsored as a ranking signal.
 */
export function assertSponsoredCannotAffectTruth(context: {
  path: string;
  sponsoredAffectedRanking?: boolean;
  sponsoredBoostInScore?: number;
}): void {
  if (process.env.NODE_ENV === "production") return;
  if (context.sponsoredAffectedRanking || (context.sponsoredBoostInScore ?? 0) > 0) {
    throw new Error(
      `[BOD70 truth isolation] sponsored must not affect ranking in ${context.path}`,
    );
  }
}
