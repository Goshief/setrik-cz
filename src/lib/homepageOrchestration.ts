import {
  compareRankedHomepageOffers,
  type HomepageRankAudit,
  type RankedHomepageOffer,
} from "@/lib/homepageRelevance";
import type { HomepageViewerSignals } from "@/lib/homepageSignals";
import {
  evaluateSponsoredPlacement,
  isSponsoredPlacementOnHomepage,
} from "@/lib/sponsoredPlacements";
import { resolvePromotionExpiry } from "@/lib/promotionExpiry";
import { buildStorePreferenceProfile, storePreferenceDecision } from "@/lib/storePreferenceEngine";

export type HomepageOrchestrationContext = {
  viewer: HomepageViewerSignals;
  now?: Date;
};

function toYmd(value: Date): string {
  return value.toISOString().slice(0, 10);
}

function mergeReasons(audit: HomepageRankAudit, reason: string) {
  if (!audit.reasons.includes(reason)) {
    audit.reasons.push(reason);
  }
}

export function applyHomepageConditionalOrchestration(
  ranked: RankedHomepageOffer[],
  context: HomepageOrchestrationContext,
): RankedHomepageOffer[] {
  const now = context.now ?? new Date();
  const {
    cartSignalFresh,
    preferredStoreId,
    todayLocalYmd: todayLocalYmdRaw,
    persona,
  } = context.viewer;
  const todayLocalYmd = todayLocalYmdRaw ?? toYmd(now);

  const enriched = ranked.map((entry) => {
    const offer = entry.offer;
    const audit: HomepageRankAudit = {
      ...entry.audit,
      sponsoredBoost: 0,
      sponsoredPriority: entry.audit.sponsoredPriority ?? 0,
      sponsoredTargetingBoost: entry.audit.sponsoredTargetingBoost ?? 0,
      storePreferenceBoost: entry.audit.storePreferenceBoost ?? 0,
      expiringTodayBoost: entry.audit.expiringTodayBoost ?? 0,
      urgencyState: entry.audit.urgencyState,
      urgencyScoreComponent: entry.audit.urgencyScoreComponent ?? 0,
      expirySource: entry.audit.expirySource,
      expiryConfidence: entry.audit.expiryConfidence,
      effectiveExpiryDate: entry.audit.effectiveExpiryDate,
      cartFirstBoost: entry.audit.cartFirstBoost ?? 0,
      orchestrationScore: entry.audit.orchestrationScore ?? entry.audit.finalScore,
      resolverWarnings: [...(entry.audit.resolverWarnings ?? [])],
      reasons: [...entry.audit.reasons],
    };

    let delta = 0;

    if (cartSignalFresh) {
      if (audit.cartMatchScore >= 95) {
        audit.cartFirstBoost = 74;
        delta += 74;
        mergeReasons(audit, "cart_first");
      } else if (audit.cartMatchScore > 0) {
        audit.cartFirstBoost = 34;
        delta += 34;
        mergeReasons(audit, "cart_first_related");
      }
    } else if (persona === "cart_user") {
      audit.resolverWarnings?.push("cart_signal_stale");
    }

    if (preferredStoreId) {
      const profile =
        context.viewer.storePreferenceProfile ??
        buildStorePreferenceProfile({
          viewerKey: context.viewer.viewerKey,
          signals: [],
          overrides: [
            {
              storeId: preferredStoreId,
              mode: "temporary",
              createdAt: now.toISOString(),
              reason: "viewer_legacy_preferred_store_cookie",
            },
          ],
          now,
        });
      const decision = storePreferenceDecision(offer, profile, ranked);
      if (decision.boost > 0) {
        audit.storePreferenceBoost = decision.boost;
        audit.storePreferenceConfidence = decision.confidence;
        audit.storePreferenceSource = context.viewer.preferredStoreSource;
        audit.storePreferenceExplanation = decision.explanation;
        audit.storePreferenceGuardrailApplied = decision.guardrailApplied;
        delta += decision.boost;
        mergeReasons(audit, "store_preference");
      }
    }

    const urgency = resolvePromotionExpiry(offer, {
      todayYmd: todayLocalYmd,
      timezone: context.viewer.timezone,
      now,
    });
    const alreadyApplied = audit.urgencyScoreComponent ?? 0;
    if (urgency.scoreComponent > alreadyApplied) {
      const additionalBoost = urgency.scoreComponent - alreadyApplied;
      audit.expiringTodayBoost = urgency.state === "expires_today" ? urgency.scoreComponent : 0;
      audit.urgencyState = urgency.state;
      audit.urgencyScoreComponent = urgency.scoreComponent;
      audit.expirySource = urgency.sourceType;
      audit.expiryConfidence = urgency.confidence;
      audit.effectiveExpiryDate = urgency.effectiveValidTo;
      delta += additionalBoost;
      if (urgency.rankExplanation) mergeReasons(audit, urgency.rankExplanation);
    }

    try {
      const sponsoredRuntime = evaluateSponsoredPlacement(
        {
          sponsored: offer.editorial_sponsored,
          sponsored_priority: offer.editorial_sponsored_priority,
          sponsored_placement: offer.editorial_sponsored_placement,
          sponsored_starts_at: offer.editorial_sponsored_starts_at,
          sponsored_ends_at: offer.editorial_sponsored_ends_at,
          sponsored_store_id: offer.editorial_sponsored_store_id,
        },
        {
          now,
          storeId: offer.store_id,
          preferredStoreId: context.viewer.preferredStoreId,
          clickedStoreIds: context.viewer.clickHistory.clickedStores,
          clickedCategories: context.viewer.clickHistory.clickedCategories,
          offerCategory: offer.category,
        },
      );
      audit.sponsoredTargetingBoost = sponsoredRuntime.targetingBoost;
      audit.sponsoredPriority = sponsoredRuntime.priority;
      audit.sponsoredBoost = 0;

      if (isSponsoredPlacementOnHomepage(sponsoredRuntime)) {
        mergeReasons(audit, "sponsored_homepage_eligible");
        sponsoredRuntime.targetingReasons.forEach((reason) => mergeReasons(audit, reason));
      } else if (offer.editorial_sponsored === true && sponsoredRuntime.inactiveReason) {
        audit.resolverWarnings?.push(`sponsored_inactive_${sponsoredRuntime.inactiveReason}`);
      }
    } catch {
      audit.resolverWarnings?.push("sponsored_resolver_failed");
    }

    audit.orchestrationScore = audit.finalScore + delta;

    return {
      ...entry,
      rankScore: audit.orchestrationScore,
      audit,
    };
  });

  return [...enriched].sort(compareRankedHomepageOffers);
}
