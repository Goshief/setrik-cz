import type { OfferRow } from "@/lib/offerDisplay";
import { resolveDisplayPriceModel } from "@/domain/offers/priceModel";
import { resolvePromotionExpiry } from "@/lib/promotionExpiry";
import { detectPriceAnomaly } from "@/lib/priceAnomalyDetection";
import { resolveConfidenceDecision } from "@/lib/confidenceGovernance";
import { evaluateOfferInvariants } from "@/lib/absurdInferenceGuardrails";

export type PromoBadgeType =
  | "price_based"
  | "urgency_based"
  | "popularity_based"
  | "personalization_based"
  | "sponsored_based";

export type PromoBadgeSource =
  | "runtime_price"
  | "runtime_urgency"
  | "runtime_popularity"
  | "runtime_personalization"
  | "runtime_sponsored"
  | "admin_override";

export type PromoBadgeDecision = {
  badgeType: PromoBadgeType;
  badgeText: string;
  badgeConfidence: number;
  badgeSource: PromoBadgeSource;
  reasonCodes: string[];
};

function text(value: unknown): string {
  return String(value ?? "").trim();
}

function num(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string" && value.trim()) {
    const parsed = Number(value.trim().replace(" ", "").replace(",", "."));
    return Number.isFinite(parsed) ? parsed : null;
  }
  return null;
}

function clamp01(value: number): number {
  return Math.max(0, Math.min(1, value));
}

function isTruthy(value: unknown): boolean {
  if (value === true) return true;
  if (typeof value === "string") return ["true", "t", "1", "yes"].includes(value.toLowerCase());
  return false;
}

function hasUnknownStatus(offer: OfferRow): boolean {
  return text(offer.review_status).toLowerCase() === "unknown";
}

function hasDisabledType(offer: OfferRow, badgeType: PromoBadgeType): boolean {
  void offer;
  void badgeType;
  return false;
}

function isInferredPrice(offer: OfferRow): boolean {
  return text(offer.price_total_type).toLowerCase() === "inferred";
}

function baseCandidates(offer: OfferRow): PromoBadgeDecision[] {
  const result: PromoBadgeDecision[] = [];
  const priceModel = resolveDisplayPriceModel(offer);
  const anomaly = detectPriceAnomaly(offer);
  const urgency = resolvePromotionExpiry(offer);

  const discount = priceModel.discountPercent;
  if (!anomaly.publicBlocked && discount != null && discount >= 10) {
    result.push({
      badgeType: "price_based",
      badgeText: discount >= 30 ? "TOP sleva" : "Vyhodna sleva",
      badgeConfidence: discount >= 30 ? 0.94 : 0.84,
      badgeSource: "runtime_price",
      reasonCodes: ["price_discount_verified"],
    });
  }

  if (urgency.badgeLabel && urgency.state !== "unknown" && urgency.confidence >= 0.75) {
    result.push({
      badgeType: "urgency_based",
      badgeText: urgency.badgeLabel,
      badgeConfidence: urgency.confidence,
      badgeSource: "runtime_urgency",
      reasonCodes: ["expiry_window_verified", `urgency_${urgency.state}`],
    });
  }

  const crossStoreConfidence = num(offer.cross_store_matching_confidence);
  if (crossStoreConfidence != null && crossStoreConfidence >= 0.9) {
    result.push({
      badgeType: "popularity_based",
      badgeText: "Casto vybirane",
      badgeConfidence: clamp01(0.7 + crossStoreConfidence * 0.25),
      badgeSource: "runtime_popularity",
      reasonCodes: ["cross_store_popularity_proxy"],
    });
  }

  const basketScore = num(offer.basket_completion_relevance_score);
  if (basketScore != null && basketScore >= 0.55) {
    result.push({
      badgeType: "personalization_based",
      badgeText: "Doporuceno k vasemu nakupu",
      badgeConfidence: clamp01(0.62 + basketScore * 0.3),
      badgeSource: "runtime_personalization",
      reasonCodes: ["basket_completion_context_match"],
    });
  }

  if (isTruthy(offer.editorial_sponsored)) {
    result.push({
      badgeType: "sponsored_based",
      badgeText: "Sponzorovano",
      badgeConfidence: 1,
      badgeSource: "runtime_sponsored",
      reasonCodes: ["sponsored_flag"],
    });
  }

  if (anomaly.publicBlocked) {
    return result.filter((item) => item.badgeType !== "price_based");
  }

  if (isInferredPrice(offer)) {
    return result.map((item) => {
      if (item.badgeType !== "price_based") return item;
      return {
        ...item,
        badgeText: "Vyhodna cena",
        badgeConfidence: Math.min(item.badgeConfidence, 0.66),
        reasonCodes: [...item.reasonCodes, "inferred_price_softened"],
      };
    });
  }

  return result;
}

export function promoBadgeGeneratorService(offer: OfferRow): PromoBadgeDecision | null {
  if (hasUnknownStatus(offer)) return null;

  const invariant = evaluateOfferInvariants(offer, {
    feature: isTruthy(offer.editorial_sponsored) ? "sponsored" : "promo_badge",
  });
  if (invariant.rejected) return null;

  const adminOverride = text(offer.editorial_promo_badge);
  if (adminOverride) {
    return {
      badgeType: "price_based",
      badgeText: adminOverride,
      badgeConfidence: 1,
      badgeSource: "admin_override",
      reasonCodes: ["admin_override"],
    };
  }

  const candidates = baseCandidates(offer)
    .filter((item) => !hasDisabledType(offer, item.badgeType))
    .filter((item) => !resolveConfidenceDecision({
      feature: "promo_badge",
      score: item.badgeConfidence,
      evidence: {
        sourceCount: item.reasonCodes.length,
        sourceQuality: item.badgeConfidence,
        sourceChain: [item.badgeSource, ...item.reasonCodes],
        retailerId: offer.store_id == null ? null : String(offer.store_id),
        ruleVersion: "promo_badge_runtime",
      },
    }).failClosed)
    .sort((a, b) => b.badgeConfidence - a.badgeConfidence);

  return candidates[0] ?? null;
}
