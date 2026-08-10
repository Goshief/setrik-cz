import type { PromoBadgeDecision } from "@/lib/promoBadgeGeneratorService";
import type { OfferRow } from "@/lib/offerDisplay";
import { detectPriceAnomaly } from "@/lib/priceAnomalyDetection";
import { resolveDisplayPriceModel } from "@/domain/offers/priceModel";
import { evaluateOfferInvariants } from "@/lib/absurdInferenceGuardrails";

export function badgeGuardrailValidator(
  offer: OfferRow,
  badge: PromoBadgeDecision | null,
): PromoBadgeDecision | null {
  if (!badge) return null;

  const anomaly = detectPriceAnomaly(offer);
  const invariant = evaluateOfferInvariants(offer, {
    feature: badge.badgeType === "sponsored_based" ? "sponsored" : "promo_badge",
  });
  const priceModel = resolveDisplayPriceModel(offer);
  const text = badge.badgeText.toLowerCase();

  if (invariant.rejected) return null;

  if (anomaly.publicBlocked && (badge.badgeType === "price_based" || text.includes("sleva"))) {
    return null;
  }

  if (text.includes("sleva") && (priceModel.discountPercent == null || priceModel.discountPercent <= 0)) {
    return null;
  }

  if (text.includes("nejlev")) {
    return null;
  }

  return badge;
}
