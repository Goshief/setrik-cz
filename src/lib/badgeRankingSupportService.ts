import type { PromoBadgeDecision } from "@/lib/promoBadgeGeneratorService";
import { applyConfidenceToRankingBoost, resolveConfidenceDecision } from "@/lib/confidenceGovernance";

export function badgeRankingSupportService(badge: PromoBadgeDecision | null): number {
  if (!badge) return 0;
  if (badge.badgeSource === "admin_override") return 0;
  const decision = resolveConfidenceDecision({
    feature: "promo_badge",
    score: badge.badgeConfidence,
    evidence: {
      sourceCount: badge.reasonCodes.length,
      sourceQuality: badge.badgeConfidence,
      modelAgreement: badge.badgeConfidence,
      sourceChain: [badge.badgeSource, ...badge.reasonCodes],
      ruleVersion: "promo_badge_runtime",
    },
  });
  return Math.round(Math.max(0, Math.min(6, applyConfidenceToRankingBoost(6, decision))));
}
