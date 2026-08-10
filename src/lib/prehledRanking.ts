import type { OfferRow } from "@/lib/offerDisplay";
import { isDbTrue, parseOfferDateYmd } from "@/lib/offerDisplay";
import {
  buildOfferPresentationModel,
  type OfferPresentationModel,
} from "@/lib/buildOfferPresentationModel";
import { isFeaturedPlacementOnSurface } from "@/lib/featuredPlacements";
import { getTitleSearchCorpus } from "@/lib/displayTitle";
import { resolvePromotionExpiry } from "@/lib/promotionExpiry";
import { detectPriceAnomaly } from "@/lib/priceAnomalyDetection";
import { compareStableOfferIdentity, sourceConfidencePenalty } from "@/lib/rankingContract";

export type PrehledPersona =
  | "guest"
  | "logged_in"
  | "cart_user"
  | "watchlist_user";

export type PrehledRankingContext = {
  persona: PrehledPersona;
  cartQueries?: string[];
  watchlistProductKeys?: string[];
  todayYmd?: string;
};

export type RankedPrehledOffer = {
  offer: OfferRow;
  rankScore: number;
  aiRelevanceScore: number;
  cartMatchScore: number;
  watchlistMatch: boolean;
  featuredBoost: number;
  featuredPriority: number;
  manualRankBoost: number;
  urgencyState: string;
  urgencyBoost: number;
  priceAnomalySeverity: string;
  priceRankPenalty: number;
  inferredPricePenalty: number;
  relevanceTag: string | null;
  tieBreakPrice?: number | null;
  tieBreakValidTo?: string;
};

function tokenize(value: string): string[] {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9\u00c0-\u017f]+/gi, " ")
    .split(/\s+/)
    .map((part) => part.trim())
    .filter((part) => part.length >= 2);
}

function toTokenSet(value: string): Set<string> {
  return new Set(tokenize(value));
}

function daysUntil(targetYmd: string, todayYmd: string): number | null {
  const target = new Date(`${targetYmd}T00:00:00Z`);
  const today = new Date(`${todayYmd}T00:00:00Z`);
  if (Number.isNaN(target.getTime()) || Number.isNaN(today.getTime())) {
    return null;
  }
  return Math.round((target.getTime() - today.getTime()) / 86400000);
}

function cartQueryMatchScore(query: string, haystackTokens: Set<string>): number {
  const queryTokens = tokenize(query);
  if (queryTokens.length === 0) return 0;

  const overlap = queryTokens.filter((token) => haystackTokens.has(token)).length;
  if (overlap === 0) return 0;
  if (overlap === queryTokens.length) return 140;
  if (overlap >= 3) return 95;
  if (overlap >= 2) return 60;
  return 25;
}

export function computePrehledAiRelevance(
  offer: OfferRow,
  todayYmd = new Date().toISOString().slice(0, 10),
): number {
  const presentation = buildOfferPresentationModel(offer);
  return computePrehledAiRelevanceFromPresentation(offer, presentation, todayYmd);
}

export function computePrehledAiRelevanceFromPresentation(
  offer: OfferRow,
  presentation: OfferPresentationModel,
  todayYmd = new Date().toISOString().slice(0, 10),
): number {
  const anomaly = detectPriceAnomaly(offer);
  const activeToday = isDbTrue(offer.is_active_today);
  const futureOffer = isDbTrue(offer.is_future);
  const hasComparableOriginal =
    presentation.originalPrice != null &&
    presentation.currentPrice != null &&
    presentation.originalPrice > presentation.currentPrice;
  const discountPercent =
    hasComparableOriginal && presentation.originalPrice != null && presentation.currentPrice != null
      ? Math.round(
          ((presentation.originalPrice - presentation.currentPrice) /
            presentation.originalPrice) *
            100,
        )
      : 0;

  let score = 0;

  if (presentation.currentPrice != null) score += 25;
  else score -= 35;
  score -= anomaly.rankPenalty;

  if (presentation.imageUrl) score += 14;
  else score -= 8;

  if (activeToday) score += 26;
  if (futureOffer) score -= 22;

  if (hasComparableOriginal) {
    score += 22;
    score += Math.min(28, Math.max(0, discountPercent));
  }

  if (presentation.hasCardPrice) score += 12;
  if (presentation.unitPriceValue != null && presentation.unitPriceUnit) score += 4;

  if (offer.editorial_section_key === "buy-now") score += 16;
  if (offer.editorial_section_key === "sale-soon") score += 6;

  const urgency = resolvePromotionExpiry(offer, { todayYmd });
  score += urgency.scoreComponent;

  return score;
}

export function rankOffersForPrehled(
  offers: OfferRow[],
  context: PrehledRankingContext,
): RankedPrehledOffer[] {
  const todayYmd = context.todayYmd ?? new Date().toISOString().slice(0, 10);
  const watchlistKeys = new Set((context.watchlistProductKeys ?? []).map(String));
  const cartQueries = (context.cartQueries ?? []).filter((value) => value.trim() !== "");

  const ranked = offers.map((offer) => {
    const presentation = buildOfferPresentationModel(offer);
    const aiRelevanceScore = computePrehledAiRelevanceFromPresentation(
      offer,
      presentation,
      todayYmd,
    );
    const haystack = [
      getTitleSearchCorpus(offer),
      offer.brand,
      offer.category,
      offer.subcategory,
      offer.store_id,
      ...(offer.search_keywords ?? []),
      ...(offer.editorial_keywords ?? []),
    ]
      .filter(Boolean)
      .join(" ");
    const haystackTokens = toTokenSet(haystack);

    const cartMatchScore = cartQueries.reduce((best, query) => {
      return Math.max(best, cartQueryMatchScore(query, haystackTokens));
    }, 0);

    const watchlistMatch = watchlistKeys.has(String(offer.id));
    const featuredOnPrehled = isFeaturedPlacementOnSurface(
      {
        enabled: Boolean(offer.editorial_featured),
        slotType: (offer.editorial_featured_slot_type as "global" | "homepage" | "prehled" | "section") ?? "global",
        placement: offer.editorial_featured_placement ?? null,
      },
      "prehled",
    );
    const featuredPriority = featuredOnPrehled ? presentation.featuredPriority ?? 0 : 0;
    const featuredBoost = featuredOnPrehled ? 48 + Math.min(42, featuredPriority) : 0;
    const manualRankBoost =
      presentation.manualRank != null
        ? Math.max(0, 45 - Math.min(45, presentation.manualRank))
        : 0;
    const watchlistBoost = watchlistMatch ? 115 : 0;
    const urgency = resolvePromotionExpiry(offer, { todayYmd });
    const anomaly = detectPriceAnomaly(offer);
    const inferredPricePenalty = sourceConfidencePenalty(offer.editorial_source_metadata);

    let relevanceTag: string | null = null;
    if (watchlistMatch) relevanceTag = "Ve sledovanych";
    else if (cartMatchScore >= 95) relevanceTag = "Hodi se do kosiku";
    else if (cartMatchScore > 0) relevanceTag = "Souvisi s kosikem";
    else if (urgency.state === "expires_today") relevanceTag = "Konci dnes";
    else if (urgency.state === "expires_tomorrow") relevanceTag = "Konci zitra";
    else if (featuredOnPrehled) relevanceTag = "Top vyber";
    else if (aiRelevanceScore >= 70) relevanceTag = "Doporuceno";

    return {
      offer,
      aiRelevanceScore,
      cartMatchScore,
      watchlistMatch,
      featuredBoost,
      featuredPriority,
      manualRankBoost,
      urgencyState: urgency.state,
      urgencyBoost: urgency.scoreComponent,
      priceAnomalySeverity: anomaly.severity,
      priceRankPenalty: anomaly.rankPenalty,
      inferredPricePenalty,
      relevanceTag,
      tieBreakPrice: presentation.currentPrice,
      tieBreakValidTo: parseOfferDateYmd(offer.valid_to) ?? "9999-12-31",
      rankScore:
        aiRelevanceScore +
        cartMatchScore +
        watchlistBoost +
        featuredBoost +
        manualRankBoost +
        urgency.scoreComponent -
        inferredPricePenalty -
        anomaly.rankPenalty,
    };
  });

  ranked.sort((a, b) => {
    if (b.rankScore !== a.rankScore) return b.rankScore - a.rankScore;
    if (b.aiRelevanceScore !== a.aiRelevanceScore) {
      return b.aiRelevanceScore - a.aiRelevanceScore;
    }
    if (b.featuredPriority !== a.featuredPriority) {
      return b.featuredPriority - a.featuredPriority;
    }

    const aPrice = a.tieBreakPrice ?? Number.MAX_SAFE_INTEGER;
    const bPrice = b.tieBreakPrice ?? Number.MAX_SAFE_INTEGER;
    if (aPrice !== bPrice) return aPrice - bPrice;

    const aValidTo = a.tieBreakValidTo ?? parseOfferDateYmd(a.offer.valid_to) ?? "9999-12-31";
    const bValidTo = b.tieBreakValidTo ?? parseOfferDateYmd(b.offer.valid_to) ?? "9999-12-31";
    if (aValidTo !== bValidTo) return aValidTo.localeCompare(bValidTo, "cs");

    return compareStableOfferIdentity(a.offer, b.offer);
  });

  return ranked;
}
