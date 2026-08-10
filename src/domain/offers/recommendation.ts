import { isDbTrue, parseOfferDateYmd, type OfferRow } from "@/lib/offerDisplay";
import { resolveDisplayPriceModel } from "./priceModel";
import { inferBrandConfidence, isBrandSafeForPublicCopy } from "./brandRules";

/** Důkazní kódy — žádné tvrzení bez odpovídajícího kódu. */
export type RecommendationReasonCode =
  | "PERCENT_VS_STANDARD"
  | "ACTIVE_VALID_PROMO"
  | "SCHEDULED_FUTURE"
  | "NO_STRONG_CLAIM";

export type RecommendationEvidence = {
  reasonCode: RecommendationReasonCode;
  /** Krátký text na kartu (konkrétní, ne halucinace). */
  cardLine: string;
  /** Volitelná číselná podpora. */
  percentOff?: number;
};

function percentOff(reference: number, current: number): number | undefined {
  if (reference <= 0 || current >= reference) return undefined;
  return Math.round(((reference - current) / reference) * 100);
}

/**
 * Vytvoří jen obhajitelné důvody — bez „nejlevnější za 3 měsíce“, pokud nemáme historii.
 */
export function buildRecommendationEvidence(
  offer: OfferRow,
): RecommendationEvidence {
  const model = resolveDisplayPriceModel(offer);
  const from = parseOfferDateYmd(offer.valid_from);
  const today = new Date().toISOString().slice(0, 10);
  const future = from != null && from > today;
  const brandConf = inferBrandConfidence(offer);

  if (
    model.referenceStandard != null &&
    model.finalDisplayPrice > 0 &&
    model.referenceStandard > model.finalDisplayPrice
  ) {
    const p = percentOff(model.referenceStandard, model.finalDisplayPrice);
    return {
      reasonCode: "PERCENT_VS_STANDARD",
      cardLine:
        p != null
          ? `Sleva ${p} % proti běžné ceně v letáku`
          : "Nižší cena než uvedená běžná cena",
      percentOff: p,
    };
  }

  if (future && isDbTrue(offer.is_future)) {
    return {
      reasonCode: "SCHEDULED_FUTURE",
      cardLine: "Akce platí od uvedeného data — sleduj start",
    };
  }

  if (isDbTrue(offer.is_active_today)) {
    return {
      reasonCode: "ACTIVE_VALID_PROMO",
      cardLine: "Aktuální akční nabídka v platnosti",
    };
  }

  const conservative = isBrandSafeForPublicCopy(brandConf)
    ? "Ověřená akční cena v obchodě"
    : "Akční cena — ověř si balení a jednotku";

  return {
    reasonCode: "NO_STRONG_CLAIM",
    cardLine: conservative,
  };
}

export type PrehledSection = "buy-now" | "sale-soon" | "often-discounted" | "none";

/** Explicitní pravidla pro sekce přehledu (žádné náhodné heuristiky z review textu). */
export function assignPrehledSection(
  offer: OfferRow,
  hasSaleFlag: boolean,
  oftenDiscountedFlag: boolean,
): PrehledSection {
  const from = parseOfferDateYmd(offer.valid_from);
  const today = new Date().toISOString().slice(0, 10);
  if (from != null && from > today) return "sale-soon";
  if (hasSaleFlag) return "buy-now";
  if (oftenDiscountedFlag) return "often-discounted";
  return "none";
}
