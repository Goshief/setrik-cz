import { createInferenceAuditEvent, type InferenceAuditValueKind } from "@/lib/bod98AiInferenceAuditTrail";
import { appendInferenceAuditEventNdjson } from "@/lib/bod98InferenceAuditAppendOnly";
import type { OfferRow } from "@/lib/offerDisplay";
import type { HomepageRankingContext, HomepageRankAudit, RankedHomepageOffer } from "@/lib/homepageRelevance";

export const HOMEPAGE_EXPLANATION_LAYER_VERSION = "bod65-homepage-explanation-v1";

export type HomepageReasonCategory =
  | "objective"
  | "personalized"
  | "behavioral"
  | "watchlist"
  | "sponsored"
  | "fallback";

export type HomepagePrivacyScope = "public" | "anonymous_session" | "user_session";

export type HomepageExplanationReason = {
  code: string;
  category: HomepageReasonCategory;
  source:
    | "ranking_audit"
    | "cart_snapshot"
    | "watchlist_event"
    | "store_preference"
    | "self_ranking"
    | "sponsored_placement"
    | "promotion_expiry"
    | "feed_quality";
  weight: number;
  confidence: number;
  privacyScope: HomepagePrivacyScope;
  disclosureRequired?: boolean;
  evidence: string[];
};

export type HomepageExplanationContext = Pick<HomepageRankingContext, "persona"> & {
  viewerKey?: string | null;
  userId?: string | null;
  cartSignalFresh?: boolean;
  watchlistEventFresh?: boolean;
  privacyScope?: HomepagePrivacyScope;
};

export type HomepageSuppressedReason = {
  code: string;
  category: HomepageReasonCategory;
  reason:
    | "low_confidence"
    | "privacy_scope"
    | "not_primary"
    | "sponsored_precedence"
    | "missing_payload"
    | "invariant_rejected";
};

export type HomepageExplanationDecision = {
  displayed: boolean;
  shortText: string | null;
  detailText: string | null;
  tooltipText: string | null;
  label: string | null;
  category: HomepageReasonCategory | null;
  primaryReasonCode: string | null;
  secondaryReasonCodes: string[];
  suppressedReasons: HomepageSuppressedReason[];
  confidence: number;
  disclosure: "sponsored" | "promoted" | null;
  textVariant: "hard" | "soft" | "hidden";
  version: string;
  audit: {
    reasonCount: number;
    sourceReasonCodes: string[];
    selectedBy: string;
    privacyScope: HomepagePrivacyScope;
  };
};

const TEXT_MAX_LENGTH = 90;

function clamp01(value: unknown, fallback = 0): number {
  const n = Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(0, Math.min(1, n));
}

function trimText(value: string): string {
  return value.length <= TEXT_MAX_LENGTH ? value : `${value.slice(0, TEXT_MAX_LENGTH - 3).trim()}...`;
}

function storeLabel(offer: OfferRow): string {
  return String(offer.store_id ?? "tomto obchode").trim() || "tomto obchode";
}

function isSponsoredOffer(entry: RankedHomepageOffer): boolean {
  return entry.slotMeta?.slotType === "sponsored";
}

function isPromotedOffer(offer: OfferRow, audit: HomepageRankAudit): boolean {
  return offer.editorial_featured === true || audit.featuredBoost > 0 || audit.featuredPriority > 0;
}

function storeConfidenceToNumber(value: string | undefined): number {
  if (value === "strong") return 0.94;
  if (value === "medium") return 0.78;
  if (value === "weak") return 0.48;
  return 0;
}

export function buildHomepageExplanationReasons(
  entry: RankedHomepageOffer,
): HomepageExplanationReason[] {
  const { audit, offer } = entry;
  const reasons: HomepageExplanationReason[] = [];

  if (isSponsoredOffer(entry)) {
    reasons.push({
      code: "sponsored_placement",
      category: "sponsored",
      source: "sponsored_placement",
      weight:
        1000 +
        (audit.sponsoredPriority ?? 0) +
        (audit.sponsoredTargetingBoost ?? 0),
      confidence: 0.99,
      privacyScope: "public",
      disclosureRequired: true,
      evidence: audit.reasons.filter(
        (reason) =>
          reason === "sponsored_homepage_eligible" ||
          reason.startsWith("sponsored_preferred") ||
          reason.startsWith("sponsored_clicked"),
      ),
    });
  }

  if (isPromotedOffer(offer, audit)) {
    reasons.push({
      code: "promoted_slot",
      category: "sponsored",
      source: "sponsored_placement",
      weight: 900 + audit.featuredBoost + audit.featuredPriority,
      confidence: 0.98,
      privacyScope: "public",
      disclosureRequired: true,
      evidence: audit.reasons.filter((reason) => reason === "featured_window" || reason === "manual_rank"),
    });
  }

  if (audit.watchlistScore >= 56 || audit.reasons.some((reason) => reason.startsWith("watchlist_"))) {
    reasons.push({
      code: audit.watchlistScore >= 140 ? "watchlist_exact_or_drop" : "watchlist_related",
      category: "watchlist",
      source: "watchlist_event",
      weight: audit.watchlistScore + 220,
      confidence: audit.watchlistScore >= 140 ? 0.95 : 0.82,
      privacyScope: "anonymous_session",
      evidence: audit.reasons.filter((reason) => reason.startsWith("watchlist_")),
    });
  }

  if (audit.cartMatchScore > 0 || audit.reasons.some((reason) => reason.startsWith("cart_"))) {
    reasons.push({
      code: audit.cartMatchScore >= 95 ? "cart_continuity" : "cart_related",
      category: "personalized",
      source: "cart_snapshot",
      weight: audit.cartMatchScore + 180,
      confidence: audit.cartMatchScore >= 95 ? 0.93 : 0.76,
      privacyScope: "anonymous_session",
      evidence: audit.reasons.filter((reason) => reason.startsWith("cart_")),
    });
  }

  const storeConfidence = storeConfidenceToNumber(audit.storePreferenceConfidence);
  if ((audit.storePreferenceBoost ?? 0) > 0 && storeConfidence > 0) {
    reasons.push({
      code: "store_preference",
      category: "personalized",
      source: "store_preference",
      weight: (audit.storePreferenceBoost ?? 0) + 130,
      confidence: storeConfidence,
      privacyScope: "user_session",
      evidence: audit.storePreferenceExplanation ?? ["store_preference"],
    });
  }

  if ((audit.selfRankingBoost ?? 0) > 0 || audit.reasons.includes("self_ranking_uplift")) {
    reasons.push({
      code: "behavioral_follow_through",
      category: "behavioral",
      source: "self_ranking",
      weight: (audit.selfRankingBoost ?? 0) + 80,
      confidence: clamp01(audit.selfRankingConfidence, 0.55),
      privacyScope: "public",
      evidence: audit.selfRankingExplanation ?? ["self_ranking_uplift"],
    });
  }

  if (
    audit.urgencyState === "expires_today" ||
    audit.urgencyState === "expires_tomorrow" ||
    audit.reasons.some((reason) => reason.startsWith("expiry_") || reason.includes("expires"))
  ) {
    reasons.push({
      code: audit.urgencyState === "expires_today" ? "objective_expires_today" : "objective_expires_soon",
      category: "objective",
      source: "promotion_expiry",
      weight: (audit.urgencyScoreComponent ?? 0) + 90,
      confidence: clamp01(audit.expiryConfidence, 0.8),
      privacyScope: "public",
      evidence: [audit.urgencyState ?? "expiry_signal"].filter(Boolean),
    });
  }

  if (audit.aiRelevanceScore >= 70 || audit.reasons.includes("feed_quality")) {
    reasons.push({
      code: "objective_feed_quality",
      category: "objective",
      source: "feed_quality",
      weight: audit.aiRelevanceScore,
      confidence: 0.86,
      privacyScope: "public",
      evidence: ["feed_quality"],
    });
  }

  return reasons.sort((a, b) => b.weight - a.weight);
}

function contextPrivacyScope(context: HomepageExplanationContext): HomepagePrivacyScope {
  if (context.privacyScope) return context.privacyScope;
  if (context.userId || context.persona === "logged_in") return "user_session";
  if (context.viewerKey || context.persona === "cart_user" || context.persona === "watchlist_user") {
    return "anonymous_session";
  }
  return "public";
}

function isReasonAllowedByPrivacy(reason: HomepageExplanationReason, scope: HomepagePrivacyScope): boolean {
  if (reason.privacyScope === "public") return true;
  if (reason.privacyScope === "anonymous_session") return scope === "anonymous_session" || scope === "user_session";
  return scope === "user_session";
}

function textForReason(
  reason: HomepageExplanationReason,
  entry: RankedHomepageOffer,
  variant: "hard" | "soft",
): { shortText: string; label: string; disclosure: "sponsored" | "promoted" | null } {
  const store = storeLabel(entry.offer);
  if (reason.code === "sponsored_placement") {
    return {
      shortText: "Sponzorovane umisteni, oddelene od organickeho poradi.",
      label: "Sponzorovano",
      disclosure: "sponsored",
    };
  }
  if (reason.code === "promoted_slot") {
    return {
      shortText: "Topovane umisteni, bez tvrzeni o nejlepsi cene.",
      label: "Topovano",
      disclosure: "promoted",
    };
  }
  if (reason.code === "watchlist_exact_or_drop") {
    return {
      shortText: variant === "hard" ? "Polozka z watchlistu je ted relevantni." : "Muze navazovat na vas watchlist.",
      label: "Watchlist",
      disclosure: null,
    };
  }
  if (reason.code === "watchlist_related") {
    return {
      shortText: "Podobne tomu, co mate ve watchlistu.",
      label: "Watchlist",
      disclosure: null,
    };
  }
  if (reason.code === "cart_continuity") {
    return {
      shortText: variant === "hard" ? "Navazuje na aktualni kosik." : "Mohlo by se hodit k aktualnimu kosiku.",
      label: "Kosik",
      disclosure: null,
    };
  }
  if (reason.code === "cart_related") {
    return {
      shortText: "Souvisi s polozkami v aktualni relaci.",
      label: "Kosik",
      disclosure: null,
    };
  }
  if (reason.code === "store_preference") {
    return {
      shortText: variant === "hard" ? `Casto volite ${store}.` : `Muze odpovidat obchodu ${store}.`,
      label: "Obchod",
      disclosure: null,
    };
  }
  if (reason.code === "behavioral_follow_through") {
    return {
      shortText: "Podobne nabidky mivaji dobry ohlas.",
      label: "Ohlas",
      disclosure: null,
    };
  }
  if (reason.code === "objective_expires_today") {
    return {
      shortText: "Akce konci dnes.",
      label: "Konci dnes",
      disclosure: null,
    };
  }
  if (reason.code === "objective_expires_soon") {
    return {
      shortText: "Akce brzy konci.",
      label: "Konci brzy",
      disclosure: null,
    };
  }
  return {
    shortText: "Často sledované",
    label: "Oblíbené",
    disclosure: null,
  };
}

function emitHomepageExplanationBod98(decision: HomepageExplanationDecision, offerId: string): void {
  let valueKind: InferenceAuditValueKind = "fallback";
  if (decision.displayed) valueKind = "calculated";
  else if (decision.suppressedReasons.some((s) => s.reason === "missing_payload")) valueKind = "missing";

  appendInferenceAuditEventNdjson(
    createInferenceAuditEvent({
      entityType: "offer",
      entityId: offerId,
      fieldName: "homepage_explanation",
      valueKind,
      confidence: decision.displayed ? decision.confidence : null,
      reason: `${decision.audit.selectedBy}|primary=${decision.primaryReasonCode ?? "none"}`,
      pipelineVersion: HOMEPAGE_EXPLANATION_LAYER_VERSION,
      modelVersion: null,
      promptVersion: null,
      source: "rules:homepage_explanation_layer",
      invocation: "rules",
    }),
  );
}

export function resolveHomepageExplanation(
  entry: RankedHomepageOffer,
  context: HomepageExplanationContext,
): HomepageExplanationDecision {
  const decision = computeHomepageExplanationDecision(entry, context);
  emitHomepageExplanationBod98(decision, String(entry.offer.id));
  return decision;
}

function computeHomepageExplanationDecision(
  entry: RankedHomepageOffer,
  context: HomepageExplanationContext,
): HomepageExplanationDecision {
  const scope = contextPrivacyScope(context);
  const sourceReasonCodes = [...entry.audit.reasons];
  const reasons = buildHomepageExplanationReasons(entry);
  const suppressedReasons: HomepageSuppressedReason[] = [];

  if (entry.audit.invariantRejected === true) {
    return {
      displayed: false,
      shortText: null,
      detailText: null,
      tooltipText: null,
      label: null,
      category: null,
      primaryReasonCode: null,
      secondaryReasonCodes: [],
      suppressedReasons: sourceReasonCodes.map((code) => ({
        code,
        category: "fallback",
        reason: "invariant_rejected",
      })),
      confidence: 0,
      disclosure: null,
      textVariant: "hidden",
      version: HOMEPAGE_EXPLANATION_LAYER_VERSION,
      audit: {
        reasonCount: reasons.length,
        sourceReasonCodes,
        selectedBy: "invariant_fail_closed",
        privacyScope: scope,
      },
    };
  }

  if (reasons.length === 0) {
    return {
      displayed: false,
      shortText: null,
      detailText: null,
      tooltipText: null,
      label: null,
      category: null,
      primaryReasonCode: null,
      secondaryReasonCodes: [],
      suppressedReasons: [
        {
          code: "missing_reason_payload",
          category: "fallback",
          reason: "missing_payload",
        },
      ],
      confidence: 0,
      disclosure: null,
      textVariant: "hidden",
      version: HOMEPAGE_EXPLANATION_LAYER_VERSION,
      audit: {
        reasonCount: 0,
        sourceReasonCodes,
        selectedBy: "fail_closed_missing_payload",
        privacyScope: scope,
      },
    };
  }

  const sponsored = reasons.find((reason) => reason.category === "sponsored" && reason.disclosureRequired);
  const candidates = sponsored ? [sponsored] : reasons;
  const primary = candidates.find((reason) => {
    if (!isReasonAllowedByPrivacy(reason, scope)) {
      suppressedReasons.push({ code: reason.code, category: reason.category, reason: "privacy_scope" });
      return false;
    }
    if (reason.confidence < 0.58) {
      suppressedReasons.push({ code: reason.code, category: reason.category, reason: "low_confidence" });
      return false;
    }
    return true;
  });

  if (!primary) {
    return {
      displayed: false,
      shortText: null,
      detailText: null,
      tooltipText: null,
      label: null,
      category: null,
      primaryReasonCode: null,
      secondaryReasonCodes: [],
      suppressedReasons,
      confidence: 0,
      disclosure: null,
      textVariant: "hidden",
      version: HOMEPAGE_EXPLANATION_LAYER_VERSION,
      audit: {
        reasonCount: reasons.length,
        sourceReasonCodes,
        selectedBy: sponsored ? "sponsored_fail_closed" : "all_reasons_suppressed",
        privacyScope: scope,
      },
    };
  }

  for (const reason of reasons) {
    if (reason.code === primary.code) continue;
    if (!isReasonAllowedByPrivacy(reason, scope)) {
      suppressedReasons.push({ code: reason.code, category: reason.category, reason: "privacy_scope" });
      continue;
    }
    if (reason.confidence < 0.58) {
      suppressedReasons.push({ code: reason.code, category: reason.category, reason: "low_confidence" });
      continue;
    }
    suppressedReasons.push({
      code: reason.code,
      category: reason.category,
      reason: sponsored && reason.category !== "sponsored" ? "sponsored_precedence" : "not_primary",
    });
  }

  const variant = primary.confidence >= 0.84 ? "hard" : "soft";
  const text = textForReason(primary, entry, variant);
  const shortText = trimText(text.shortText);
  return {
    displayed: true,
    shortText,
    detailText: shortText,
    tooltipText: shortText,
    label: text.label,
    category: primary.category,
    primaryReasonCode: primary.code,
    secondaryReasonCodes: reasons.filter((reason) => reason.code !== primary.code).map((reason) => reason.code),
    suppressedReasons,
    confidence: Number(primary.confidence.toFixed(3)),
    disclosure: text.disclosure,
    textVariant: variant,
    version: HOMEPAGE_EXPLANATION_LAYER_VERSION,
    audit: {
      reasonCount: reasons.length,
      sourceReasonCodes,
      selectedBy: sponsored ? "sponsored_disclosure_precedence" : "highest_weight_allowed_reason",
      privacyScope: scope,
    },
  };
}

export function attachHomepageExplanationToOffer(
  offer: OfferRow,
  decision: HomepageExplanationDecision,
): OfferRow {
  return {
    ...offer,
    editorial_source_metadata: {
      ...(offer.editorial_source_metadata ?? {}),
      homepage_explanation: {
        source: "calculated",
        confidence: decision.confidence,
        updated_at: new Date(0).toISOString(),
        pipeline_version: HOMEPAGE_EXPLANATION_LAYER_VERSION,
        value: decision,
        inference_used: false,
        inference_type: "ranking_reason_policy",
        source_fields_used: ["homepage_rank_audit"],
        formula_or_rule_id: decision.audit.selectedBy,
        computed_at: new Date(0).toISOString(),
        computed_by_version: HOMEPAGE_EXPLANATION_LAYER_VERSION,
      },
    },
    editorial_explain: decision.displayed && decision.shortText
      ? [...new Set([...(offer.editorial_explain ?? []), decision.shortText])]
      : offer.editorial_explain,
  };
}

export function explainHomepageRankingBatch(
  ranked: RankedHomepageOffer[],
  context: HomepageExplanationContext,
): Array<RankedHomepageOffer & { explanation: HomepageExplanationDecision }> {
  return ranked.map((entry) => ({
    ...entry,
    explanation: resolveHomepageExplanation(entry, context),
  }));
}
