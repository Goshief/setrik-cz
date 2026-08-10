import type { HomepageFeedItemWithSlot } from "@/lib/homepage/sponsored/types";
import type { OfferRow } from "@/lib/offerDisplay";
import { buildOfferPresentationModel } from "@/lib/buildOfferPresentationModel";
import { computePrehledAiRelevanceFromPresentation } from "@/lib/prehledRanking";
import { isFeaturedPlacementOnSurface } from "@/lib/featuredPlacements";
import { getTitleSearchCorpus } from "@/lib/displayTitle";
import { resolvePromotionExpiry } from "@/lib/promotionExpiry";
import { detectPriceAnomaly } from "@/lib/priceAnomalyDetection";
import { applyInvariantToRankingBoost, evaluateOfferInvariants } from "@/lib/absurdInferenceGuardrails";
import {
  compareStableOfferIdentity,
  parseRankingDateYmd,
  sourceConfidencePenalty,
} from "@/lib/rankingContract";

export type HomepageClickHistory = {
  viewerKey: string | null;
  clickedOfferIds: string[];
  clickedCategories: string[];
  clickedBrands: string[];
  clickedStores: string[];
  clickedTerms: string[];
  eventCount: number;
};

export type HomepageSignalProfile = {
  offerId: string;
  category: string | null;
  subcategory: string | null;
  brand: string | null;
  storeId: string | null;
  terms: string[];
};

export type HomepageRankingContext = {
  persona: "guest" | "logged_in" | "cart_user" | "watchlist_user";
  cartQueries?: string[];
  watchlistProductKeys?: string[];
  watchlistProfiles?: HomepageSignalProfile[];
  clickHistory?: HomepageClickHistory;
  todayYmd?: string;
};

export type HomepageRankAudit = {
  aiRelevanceScore: number;
  cartMatchScore: number;
  watchlistScore: number;
  clickHistoryScore: number;
  featuredBoost: number;
  featuredPriority: number;
  sponsoredBoost?: number;
  sponsoredPriority?: number;
  sponsoredTargetingBoost?: number;
  storePreferenceBoost?: number;
  storePreferenceConfidence?: string;
  storePreferenceSource?: string;
  storePreferenceExplanation?: string[];
  storePreferenceGuardrailApplied?: boolean;
  selfRankingBoost?: number;
  selfRankingConfidence?: number;
  selfRankingVersion?: string;
  selfRankingExplanation?: string[];
  selfRankingSampleGuardrail?: string;
  selfRankingSponsoredLeakageBlocked?: boolean;
  expiringTodayBoost?: number;
  urgencyState?: string;
  urgencyScoreComponent?: number;
  expirySource?: string;
  expiryConfidence?: number;
  effectiveExpiryDate?: string | null;
  cartFirstBoost?: number;
  manualRankBoost: number;
  inferredPricePenalty?: number;
  priceAnomalyPenalty?: number;
  priceAnomalySeverity?: string;
  priceAnomalyType?: string;
  pricePublicBlocked?: boolean;
  invariantRejected?: boolean;
  invariantViolations?: string[];
  finalScore: number;
  orchestrationScore?: number;
  resolverWarnings?: string[];
  reasons: string[];
};

export type RankedHomepageOffer = {
  offer: OfferRow;
  rankScore: number;
  relevanceTag: string | null;
  audit: HomepageRankAudit;
  tieBreakPrice?: number | null;
  tieBreakValidTo?: string;
  /** Populated after sponsored slot merge (BOD 70); organic ranking ignores this. */
  slotMeta?: HomepageFeedItemWithSlot;
};

function getHomepageTieBreakPrice(entry: RankedHomepageOffer): number {
  if (entry.tieBreakPrice !== undefined) {
    return entry.tieBreakPrice ?? Number.MAX_SAFE_INTEGER;
  }
  return buildOfferPresentationModel(entry.offer).currentPrice ?? Number.MAX_SAFE_INTEGER;
}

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

function overlapScore(terms: string[], haystackTokens: Set<string>, weights: number[]) {
  if (terms.length === 0) return 0;
  const overlap = [...new Set(terms)].filter((term) => haystackTokens.has(term)).length;
  if (overlap === 0) return 0;
  if (overlap >= 4) return weights[0] ?? 0;
  if (overlap === 3) return weights[1] ?? 0;
  if (overlap === 2) return weights[2] ?? 0;
  return weights[3] ?? 0;
}

function cartQueryMatchScore(query: string, haystackTokens: Set<string>): number {
  const queryTokens = tokenize(query);
  if (queryTokens.length === 0) return 0;
  return overlapScore(queryTokens, haystackTokens, [140, 95, 60, 25]);
}

function offerHaystack(offer: OfferRow): string {
  return [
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
}

function watchlistAffinityScore(
  offer: OfferRow,
  haystackTokens: Set<string>,
  watchlistKeys: Set<string>,
  profiles: HomepageSignalProfile[],
): { score: number; reasons: string[] } {
  const reasons: string[] = [];
  let score = 0;

  if (watchlistKeys.has(String(offer.id))) {
    score += 140;
    reasons.push("watchlist_exact");
  }

  for (const profile of profiles) {
    if (profile.offerId === String(offer.id)) continue;
    if (profile.category && profile.category === offer.category) {
      score = Math.max(score, 42);
    }
    if (profile.subcategory && profile.subcategory === offer.subcategory) {
      score = Math.max(score, 56);
    }
    if (profile.brand && profile.brand === offer.brand) {
      score = Math.max(score, 28);
    }
    if (profile.storeId && profile.storeId === offer.store_id) {
      score = Math.max(score, 18);
    }
    const tokenScore = overlapScore(profile.terms, haystackTokens, [65, 48, 30, 12]);
    score = Math.max(score, tokenScore);
  }

  if (score >= 140) reasons.push("watchlist_similarity");
  else if (score >= 56) reasons.push("watchlist_related");
  else if (score > 0) reasons.push("watchlist_weak");

  return { score: Math.min(score, 140), reasons };
}

function clickHistoryAffinityScore(
  offer: OfferRow,
  haystackTokens: Set<string>,
  clickHistory: HomepageClickHistory | undefined,
): { score: number; reasons: string[] } {
  if (!clickHistory || clickHistory.eventCount === 0) {
    return { score: 0, reasons: [] };
  }

  let score = 0;
  const reasons: string[] = [];

  if (clickHistory.clickedOfferIds.includes(String(offer.id))) {
    score += 120;
    reasons.push("clicked_offer_return");
  }
  if (offer.category && clickHistory.clickedCategories.includes(offer.category)) {
    score += 38;
    reasons.push("clicked_category");
  }
  if (offer.brand && clickHistory.clickedBrands.includes(offer.brand)) {
    score += 24;
    reasons.push("clicked_brand");
  }
  if (offer.store_id && clickHistory.clickedStores.includes(String(offer.store_id))) {
    score += 18;
    reasons.push("clicked_store");
  }

  const tokenScore = overlapScore(clickHistory.clickedTerms, haystackTokens, [90, 64, 38, 14]);
  if (tokenScore > 0) {
    score += tokenScore;
    reasons.push("clicked_terms");
  }

  return { score: Math.min(score, 150), reasons };
}

/**
 * BOD 75 — sdílený deterministic tie-break pro homepage ranked řádky (organic score už v rankScore).
 * Použití: primární relevance sort, CTR self-ranking reorder, orchestration reorder.
 */
export function compareRankedHomepageOffers(a: RankedHomepageOffer, b: RankedHomepageOffer): number {
  if (b.rankScore !== a.rankScore) return b.rankScore - a.rankScore;
  if (b.audit.aiRelevanceScore !== a.audit.aiRelevanceScore) {
    return b.audit.aiRelevanceScore - a.audit.aiRelevanceScore;
  }
  if (b.audit.featuredPriority !== a.audit.featuredPriority) {
    return b.audit.featuredPriority - a.audit.featuredPriority;
  }

  const aPrice = getHomepageTieBreakPrice(a);
  const bPrice = getHomepageTieBreakPrice(b);
  if (aPrice !== bPrice) return aPrice - bPrice;

  const aValidTo = a.tieBreakValidTo ?? parseRankingDateYmd(a.offer.valid_to, "9999-12-31");
  const bValidTo = b.tieBreakValidTo ?? parseRankingDateYmd(b.offer.valid_to, "9999-12-31");
  if (aValidTo !== bValidTo) return aValidTo.localeCompare(bValidTo, "cs");

  return compareStableOfferIdentity(a.offer, b.offer);
}

function diversifyRankedOffers(ranked: RankedHomepageOffer[]): RankedHomepageOffer[] {
  const remaining = [...ranked];
  const out: RankedHomepageOffer[] = [];

  while (remaining.length > 0) {
    const previous = out[out.length - 1]?.offer ?? null;
    const pickIndex = remaining.findIndex((candidate, index) => {
      if (index >= 5) return true;
      if (!previous) return true;
      const sameCategory =
        previous.category &&
        candidate.offer.category &&
        previous.category === candidate.offer.category;
      const sameStore =
        previous.store_id &&
        candidate.offer.store_id &&
        previous.store_id === candidate.offer.store_id;
      return !sameCategory && !sameStore;
    });

    out.push(remaining.splice(pickIndex >= 0 ? pickIndex : 0, 1)[0]!);
  }

  return out;
}

function capFeaturedDensity(ranked: RankedHomepageOffer[]): RankedHomepageOffer[] {
  const featuredTopCap = 2;
  const topWindow = 8;
  let featuredSeen = 0;
  const demoted: RankedHomepageOffer[] = [];
  const kept: RankedHomepageOffer[] = [];

  ranked.forEach((entry, index) => {
    const featured = isFeaturedPlacementOnSurface(
      {
        enabled: Boolean(entry.offer.editorial_featured),
        slotType: entry.offer.editorial_featured_slot_type,
        placement: entry.offer.editorial_featured_placement,
      },
      "homepage",
    );
    if (index < topWindow && featured) {
      if (featuredSeen >= featuredTopCap) {
        demoted.push(entry);
        return;
      }
      featuredSeen += 1;
    }
    kept.push(entry);
  });

  return [...kept, ...demoted];
}

export function rankHomepageOffers(
  offers: OfferRow[],
  context: HomepageRankingContext,
): RankedHomepageOffer[] {
  const todayYmd = context.todayYmd ?? new Date().toISOString().slice(0, 10);
  const watchlistKeys = new Set((context.watchlistProductKeys ?? []).map(String));
  const cartQueries = (context.cartQueries ?? []).filter((value) => value.trim() !== "");
  const watchlistProfiles = context.watchlistProfiles ?? [];

  const ranked = offers.map((offer) => {
    const presentation = buildOfferPresentationModel(offer);
    const haystackTokens = toTokenSet(offerHaystack(offer));
    const aiRelevanceScore = computePrehledAiRelevanceFromPresentation(
      offer,
      presentation,
      todayYmd,
    );
    const cartMatchScore = cartQueries.reduce((best, query) => {
      return Math.max(best, cartQueryMatchScore(query, haystackTokens));
    }, 0);
    const watchlist = watchlistAffinityScore(
      offer,
      haystackTokens,
      watchlistKeys,
      watchlistProfiles,
    );
    const clickHistory = clickHistoryAffinityScore(
      offer,
      haystackTokens,
      context.clickHistory,
    );
    const featuredOnHomepage = isFeaturedPlacementOnSurface(
      {
        enabled: Boolean(offer.editorial_featured),
        slotType: offer.editorial_featured_slot_type,
        placement: offer.editorial_featured_placement,
      },
      "homepage",
    );
    const featuredPriority = featuredOnHomepage ? presentation.featuredPriority ?? 0 : 0;
    const featuredBoost = featuredOnHomepage ? 20 + Math.min(28, featuredPriority) : 0;
    const manualRankBoost =
      presentation.manualRank != null
        ? Math.max(0, 18 - Math.min(18, presentation.manualRank))
        : 0;
    const priceTotalMetadata = offer.editorial_source_metadata?.price_total;
    const urgency = resolvePromotionExpiry(offer, { todayYmd });
    const anomaly = detectPriceAnomaly(offer);
    const invariant = evaluateOfferInvariants(offer, {
      feature: offer.editorial_sponsored ? "sponsored" : "ranking",
    });
    const inferredPricePenalty = sourceConfidencePenalty(offer.editorial_source_metadata);

    const reasons = [
      ...(cartMatchScore >= 95
        ? ["cart_strong"]
        : cartMatchScore > 0
          ? ["cart_related"]
          : []),
      ...watchlist.reasons,
      ...clickHistory.reasons,
    ];
    if (featuredBoost > 0) reasons.push("featured_window");
    if (manualRankBoost > 0) reasons.push("manual_rank");
    if (inferredPricePenalty > 0) reasons.push("inferred_price_penalty");
    if (anomaly.flag) reasons.push(`price_anomaly_${anomaly.type}_${anomaly.severity}`);
    if (invariant.rejected) reasons.push(...invariant.violations.map((item) => `invariant_reject_${item.code}`));
    if (urgency.rankExplanation) reasons.push(urgency.rankExplanation);
    if (aiRelevanceScore >= 70) reasons.push("feed_quality");

    let relevanceTag: string | null = null;
    if (watchlist.score >= 140) relevanceTag = "Ve sledovanych";
    else if (cartMatchScore >= 95) relevanceTag = "Hodi se do kosiku";
    else if (clickHistory.score >= 90) relevanceTag = "Navazuje na vase kliky";
    else if (watchlist.score >= 56) relevanceTag = "Podobne sledovanym";
    else if (cartMatchScore > 0) relevanceTag = "Souvisi s kosikem";
    else if (urgency.state === "expires_today") relevanceTag = "Konci dnes";
    else if (urgency.state === "expires_tomorrow") relevanceTag = "Konci zitra";
    else if (aiRelevanceScore >= 70) relevanceTag = "Doporuceno";

    const rankScore =
      aiRelevanceScore +
      cartMatchScore +
      watchlist.score +
      clickHistory.score +
      applyInvariantToRankingBoost(featuredBoost, invariant) +
      manualRankBoost -
      inferredPricePenalty +
      applyInvariantToRankingBoost(urgency.scoreComponent, invariant) -
      anomaly.rankPenalty;

    return {
      offer,
      rankScore,
      relevanceTag,
      tieBreakPrice: presentation.currentPrice,
      tieBreakValidTo: parseRankingDateYmd(offer.valid_to, "9999-12-31"),
      audit: {
        aiRelevanceScore,
        cartMatchScore,
        watchlistScore: watchlist.score,
        clickHistoryScore: clickHistory.score,
        featuredBoost,
        featuredPriority,
        manualRankBoost,
        expiringTodayBoost: invariant.rejected ? 0 : urgency.state === "expires_today" ? urgency.scoreComponent : 0,
        urgencyState: urgency.state,
        urgencyScoreComponent: invariant.rejected ? 0 : urgency.scoreComponent,
        expirySource: urgency.sourceType,
        expiryConfidence: urgency.confidence,
        effectiveExpiryDate: urgency.effectiveValidTo,
        inferredPricePenalty,
        priceAnomalyPenalty: anomaly.rankPenalty,
        priceAnomalySeverity: anomaly.severity,
        priceAnomalyType: anomaly.type,
        pricePublicBlocked: anomaly.publicBlocked,
        invariantRejected: invariant.rejected,
        invariantViolations: invariant.violations.map((item) => item.code),
        finalScore: rankScore,
        reasons: [...new Set(reasons)],
      },
    };
  });

  ranked.sort(compareRankedHomepageOffers);
  return capFeaturedDensity(diversifyRankedOffers(ranked));
}
