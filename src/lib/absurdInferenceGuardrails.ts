import { createInferenceAuditEvent, type InferenceAuditValueKind } from "@/lib/bod98AiInferenceAuditTrail";
import { appendInferenceAuditEventNdjson } from "@/lib/bod98InferenceAuditAppendOnly";
import { resolveDisplayPriceModel } from "@/domain/offers/priceModel";
import type { OfferRow } from "@/lib/offerDisplay";
import { parsePrice } from "@/lib/parsePrice";

export const ABSURD_INFERENCE_GUARDRAIL_VERSION = "bod57-hard-fail-absurd-inference-v1";

export type InvariantFeature =
  | "pricing"
  | "promo_badge"
  | "bundle"
  | "cheapest_meal"
  | "cross_store_alternative"
  | "watchlist_alert"
  | "ocr_rescue"
  | "ranking"
  | "sponsored";

export type InvariantViolationCode =
  | "promo_price_inversion"
  | "card_price_inversion"
  | "percent_off_math_conflict"
  | "unit_price_inconsistent"
  | "bundle_more_expensive_than_singles"
  | "meal_false_cheapest"
  | "meal_swap_negative_savings"
  | "cross_store_negative_savings"
  | "cross_store_pack_mismatch"
  | "watchlist_false_drop"
  | "watchlist_comparator_mismatch"
  | "ocr_split_block_mismatch"
  | "missing_comparator";

export type InvariantSeverity = "info" | "warning" | "hard_reject" | "critical";
export type InvariantAction =
  | "hide_ui_claim"
  | "remove_badge"
  | "ranking_blocked"
  | "planner_fallback"
  | "watchlist_alert_blocked"
  | "export_pruned"
  | "admin_reject_queue";

export type InvariantViolation = {
  code: InvariantViolationCode;
  severity: InvariantSeverity;
  message: string;
  rawValues: Record<string, unknown>;
  sourceFields: string[];
};

export type InvariantDecision = {
  ok: boolean;
  rejected: boolean;
  feature: InvariantFeature;
  entityId: string;
  actions: InvariantAction[];
  fallbackWording: "none" | "hidden" | "weak_unreliable" | "needs_review";
  violations: InvariantViolation[];
  audit: {
    ruleVersion: string;
    checkedAt: string;
    retailerId: string | null;
    importBatchId: string | null;
    modelVersion: string | null;
    humanExceptionTemplate: string | null;
    downstreamStopped: Array<"ui" | "ranking" | "planner" | "watchlist" | "export" | "analytics">;
  };
};

export type InvariantRejectQueueItem = {
  entityId: string;
  feature: InvariantFeature;
  retailerId: string | null;
  importBatchId: string | null;
  risk: "medium" | "high" | "critical";
  invariant: InvariantViolationCode;
  reason: string;
  decision: InvariantDecision;
};

export type InvariantDriftSnapshot = {
  retailerId: string;
  feature: InvariantFeature;
  sampleCount: number;
  rejectRatio: number;
  alert: "none" | "retailer_reject_spike" | "model_regression_suspected";
  version: string;
};

export type RetailerExceptionTemplate = {
  id: string;
  retailerId: string | null;
  feature: InvariantFeature;
  allowedViolation: InvariantViolationCode;
  maxDelta?: number;
  approvedBy: string;
  reason: string;
};

const invariantDecisionCache = new WeakMap<OfferRow, Map<InvariantFeature, InvariantDecision>>();

function text(value: unknown): string {
  return String(value ?? "").trim();
}

function bool(value: unknown): boolean {
  if (value === true) return true;
  if (typeof value === "string") return ["true", "t", "1", "yes"].includes(value.toLowerCase());
  return false;
}

function round(value: number): number {
  return Number(value.toFixed(4));
}

function severityRank(severity: InvariantSeverity): number {
  return severity === "critical" ? 4 : severity === "hard_reject" ? 3 : severity === "warning" ? 2 : 1;
}

function productSize(offer: OfferRow): { unit: string; qty: number } | null {
  const unit = text(offer.unit_base ?? offer.pack_unit).toLowerCase();
  const qty =
    parsePrice(offer.multipack_total_base_qty) ??
    parsePrice(offer.unit_base_qty) ??
    parsePrice(offer.pack_unit_qty);
  if (!unit || qty == null || qty <= 0) return null;
  if (unit === "kg") return { unit: "g", qty: qty * 1000 };
  if (unit === "l") return { unit: "ml", qty: qty * 1000 };
  return { unit, qty };
}

function unitCompatible(left: OfferRow, right: OfferRow): boolean {
  const a = productSize(left);
  const b = productSize(right);
  if (!a || !b) return true;
  if (a.unit !== b.unit) return false;
  const ratio = a.qty / b.qty;
  return ratio >= 0.7 && ratio <= 1.4;
}

function violation(
  code: InvariantViolationCode,
  severity: InvariantSeverity,
  message: string,
  rawValues: Record<string, unknown>,
  sourceFields: string[],
): InvariantViolation {
  return { code, severity, message, rawValues, sourceFields };
}

function hasApprovedException(
  violationCode: InvariantViolationCode,
  feature: InvariantFeature,
  retailerId: string | null,
  templates: RetailerExceptionTemplate[] | undefined,
): RetailerExceptionTemplate | null {
  return templates?.find((template) =>
    template.feature === feature &&
    template.allowedViolation === violationCode &&
    (template.retailerId == null || template.retailerId === retailerId),
  ) ?? null;
}

function decision(params: {
  feature: InvariantFeature;
  entityId: string;
  retailerId?: string | null;
  importBatchId?: string | number | null;
  modelVersion?: string | null;
  violations: InvariantViolation[];
  checkedAt?: string;
  exceptionTemplate?: RetailerExceptionTemplate | null;
}): InvariantDecision {
  const hard = params.violations.some((item) => severityRank(item.severity) >= severityRank("hard_reject"));
  const rejected = hard && !params.exceptionTemplate;
  const actions: InvariantAction[] = rejected
    ? ["hide_ui_claim", "remove_badge", "ranking_blocked", "planner_fallback", "watchlist_alert_blocked", "export_pruned", "admin_reject_queue"]
    : params.violations.length > 0
      ? ["hide_ui_claim", "admin_reject_queue"]
      : [];
  return {
    ok: !rejected,
    rejected,
    feature: params.feature,
    entityId: params.entityId,
    actions: [...new Set(actions)],
    fallbackWording: rejected ? "hidden" : params.violations.length > 0 ? "needs_review" : "none",
    violations: params.violations,
    audit: {
      ruleVersion: ABSURD_INFERENCE_GUARDRAIL_VERSION,
      checkedAt: params.checkedAt ?? new Date().toISOString(),
      retailerId: params.retailerId ?? null,
      importBatchId: params.importBatchId == null ? null : String(params.importBatchId),
      modelVersion: params.modelVersion ?? null,
      humanExceptionTemplate: params.exceptionTemplate?.id ?? null,
      downstreamStopped: rejected ? ["ui", "ranking", "planner", "watchlist", "export", "analytics"] : [],
    },
  };
}

export function evaluateOfferInvariants(
  offer: OfferRow,
  options: {
    feature?: InvariantFeature;
    checkedAt?: string;
    exceptionTemplates?: RetailerExceptionTemplate[];
    ocrBlockProductKeys?: string[];
  } = {},
): InvariantDecision {
  const feature = options.feature ?? "pricing";
  const cacheable =
    !options.checkedAt &&
    !options.exceptionTemplates &&
    !options.ocrBlockProductKeys;
  if (cacheable) {
    const cached = invariantDecisionCache.get(offer)?.get(feature);
    if (cached) return cached;
  }
  const total = parsePrice(offer.price_total);
  const standard = parsePrice(offer.price_standard);
  const afterSale = parsePrice(offer.price_after_sale);
  const card = parsePrice(offer.price_with_loyalty_card);
  const promoType = text(offer.promo_type).toLowerCase();
  const violations: InvariantViolation[] = [];
  const retailerId = offer.store_id == null ? null : String(offer.store_id);

  if (standard != null && total != null && standard < total && ["sale_price", "flyer", "loyalty_card"].includes(promoType)) {
    violations.push(violation(
      "promo_price_inversion",
      "hard_reject",
      "Claimed promo has original price below current price",
      { price_standard: standard, price_total: total, promo_type: offer.promo_type },
      ["price_standard", "price_total", "promo_type"],
    ));
  }
  if (standard != null && afterSale != null && standard < afterSale) {
    violations.push(violation(
      "promo_price_inversion",
      "hard_reject",
      "Claimed after-sale price is above original price",
      { price_standard: standard, price_after_sale: afterSale },
      ["price_standard", "price_after_sale"],
    ));
  }
  if (bool(offer.has_loyalty_card_price) && card != null && total != null && card > total) {
    violations.push(violation(
      "card_price_inversion",
      "hard_reject",
      "Card price is higher than public non-card price",
      { price_with_loyalty_card: card, price_total: total },
      ["price_with_loyalty_card", "price_total", "has_loyalty_card_price"],
    ));
  }
  const headline = `${offer.extracted_name ?? ""} ${offer.normalized_name ?? ""}`;
  const pct = headline.match(/(?:-|sleva\s*)?(\d{1,2})\s*%/i);
  if (pct && standard != null && total != null && standard > 0) {
    const claimed = Number(pct[1]) / 100;
    const actual = (standard - total) / standard;
    if (claimed > 0.05 && actual < claimed - 0.12) {
      violations.push(violation(
        "percent_off_math_conflict",
        "hard_reject",
        "Claimed percent off does not match price math",
        { claimed_percent: claimed, actual_percent: round(actual), price_standard: standard, price_total: total },
        ["extracted_name", "price_standard", "price_total"],
      ));
    }
  }
  const declaredUnit = parsePrice(offer.unit_price_value);
  const size = productSize(offer);
  if (declaredUnit != null && total != null && size && ["g", "ml"].includes(size.unit)) {
    const computed = (total / size.qty) * 1000;
    if (computed > 0 && Math.abs(declaredUnit - computed) / Math.max(declaredUnit, computed) > 0.45) {
      violations.push(violation(
        "unit_price_inconsistent",
        "hard_reject",
        "Declared unit price conflicts with total price and pack size",
        { unit_price_value: declaredUnit, computed_unit_price: round(computed), price_total: total, qty: size.qty, unit: size.unit },
        ["unit_price_value", "price_total", "unit_base_qty", "unit_base"],
      ));
    }
  }
  if (options.ocrBlockProductKeys && new Set(options.ocrBlockProductKeys.filter(Boolean)).size > 1) {
    violations.push(violation(
      "ocr_split_block_mismatch",
      "hard_reject",
      "OCR rescue merged blocks from different products",
      { ocrBlockProductKeys: options.ocrBlockProductKeys },
      ["ocr_blocks"],
    ));
  }

  const exception = violations
    .map((item) => hasApprovedException(item.code, feature, retailerId, options.exceptionTemplates))
    .find(Boolean) ?? null;

  const invDecision = decision({
    feature,
    entityId: String(offer.id),
    retailerId,
    importBatchId: offer.import_id,
    modelVersion: offer.pipeline_version ?? null,
    violations,
    checkedAt: options.checkedAt,
    exceptionTemplate: exception,
  });

  emitEvaluateOfferInvariantBod98(invDecision);
  if (cacheable) {
    const offerCache = invariantDecisionCache.get(offer) ?? new Map<InvariantFeature, InvariantDecision>();
    offerCache.set(feature, invDecision);
    invariantDecisionCache.set(offer, offerCache);
  }
  return invDecision;
}

function emitEvaluateOfferInvariantBod98(d: InvariantDecision): void {
  let valueKind: InferenceAuditValueKind = "exact";
  if (d.rejected) valueKind = "rejected";
  else if (d.violations.length > 0) valueKind = "fallback";

  appendInferenceAuditEventNdjson(
    createInferenceAuditEvent({
      entityType: "offer",
      entityId: d.entityId,
      fieldName: `invariant_${d.feature}`,
      valueKind,
      confidence: valueKind === "exact" ? 0.96 : valueKind === "fallback" ? 0.74 : null,
      reason:
        d.violations.length > 0
          ? d.violations.map((v) => `${v.code}:${v.severity}`).join("|")
          : "no_violation",
      pipelineVersion: ABSURD_INFERENCE_GUARDRAIL_VERSION,
      modelVersion: d.audit.modelVersion,
      promptVersion: null,
      source: "rules:absurd_inference_guardrails",
      invocation: "rules",
    }),
  );
}

export function evaluateBundleInvariant(params: {
  entityId: string;
  retailerId?: string | null;
  claimedBundleTotal: number;
  equivalentSinglesTotal: number | null;
  promoLabel?: string | null;
  checkedAt?: string;
  exceptionTemplates?: RetailerExceptionTemplate[];
}): InvariantDecision {
  const violations: InvariantViolation[] = [];
  if (params.equivalentSinglesTotal == null) {
    violations.push(violation(
      "missing_comparator",
      "warning",
      "Bundle claim has no comparable single-item baseline",
      { claimedBundleTotal: params.claimedBundleTotal },
      ["equivalentSinglesTotal"],
    ));
  } else if (params.claimedBundleTotal > params.equivalentSinglesTotal + 0.01) {
    violations.push(violation(
      "bundle_more_expensive_than_singles",
      "hard_reject",
      "Claimed bundle deal is more expensive than equivalent singles",
      { claimedBundleTotal: params.claimedBundleTotal, equivalentSinglesTotal: params.equivalentSinglesTotal, promoLabel: params.promoLabel },
      ["claimedBundleTotal", "equivalentSinglesTotal"],
    ));
  }
  const exception = violations
    .map((item) => hasApprovedException(item.code, "bundle", params.retailerId ?? null, params.exceptionTemplates))
    .find(Boolean) ?? null;
  return decision({
    feature: "bundle",
    entityId: params.entityId,
    retailerId: params.retailerId,
    violations,
    checkedAt: params.checkedAt,
    exceptionTemplate: exception,
  });
}

export function evaluateCheapestMealInvariant(params: {
  entityId: string;
  chosenCost: number;
  alternatives: Array<{ id: string; cost: number }>;
  claimedSavings?: number | null;
  checkedAt?: string;
}): InvariantDecision {
  const best = params.alternatives.reduce<number | null>((min, item) => (
    Number.isFinite(item.cost) ? Math.min(min ?? item.cost, item.cost) : min
  ), null);
  const violations: InvariantViolation[] = [];
  if (best != null && params.chosenCost > best + 0.01) {
    violations.push(violation(
      "meal_false_cheapest",
      "hard_reject",
      "Chosen meal is not the cheapest considered variant",
      { chosenCost: params.chosenCost, bestAlternative: best, alternatives: params.alternatives },
      ["chosenCost", "alternatives"],
    ));
  }
  if (params.claimedSavings != null && params.claimedSavings < -0.01) {
    violations.push(violation(
      "meal_swap_negative_savings",
      "hard_reject",
      "Meal swap labeled cheaper would increase total cost",
      { claimedSavings: params.claimedSavings },
      ["claimedSavings"],
    ));
  }
  return decision({ feature: "cheapest_meal", entityId: params.entityId, violations, checkedAt: params.checkedAt });
}

export function evaluateCrossStoreInvariant(params: {
  anchor: OfferRow;
  candidate: OfferRow;
  priceDelta: number | null;
  claimCheaper?: boolean;
  checkedAt?: string;
}): InvariantDecision {
  const violations: InvariantViolation[] = [];
  if (params.claimCheaper !== false && params.priceDelta != null && params.priceDelta >= -0.01) {
    violations.push(violation(
      "cross_store_negative_savings",
      "hard_reject",
      "Cross-store alternative claims cheaper without positive savings",
      { priceDelta: params.priceDelta },
      ["priceDelta"],
    ));
  }
  if (!unitCompatible(params.anchor, params.candidate)) {
    violations.push(violation(
      "cross_store_pack_mismatch",
      "hard_reject",
      "Cross-store cheaper claim compares incompatible pack sizes",
      { anchorSize: productSize(params.anchor), candidateSize: productSize(params.candidate) },
      ["unit_base", "unit_base_qty"],
    ));
  }
  return decision({
    feature: "cross_store_alternative",
    entityId: `${params.anchor.id}:${params.candidate.id}`,
    retailerId: params.candidate.store_id == null ? null : String(params.candidate.store_id),
    importBatchId: params.candidate.import_id,
    modelVersion: params.candidate.pipeline_version ?? null,
    violations,
    checkedAt: params.checkedAt,
  });
}

export function evaluateWatchlistAlertInvariant(params: {
  entityId: string;
  currentPrice: number | null;
  priorPrice: number | null;
  claimedDropPercent?: number | null;
  sameComparableFamily: boolean;
  currentStoreId?: string | null;
  priorStoreId?: string | null;
  minDropPercent?: number;
  checkedAt?: string;
}): InvariantDecision {
  const minDrop = params.minDropPercent ?? 0.03;
  const violations: InvariantViolation[] = [];
  if (!params.sameComparableFamily || (params.priorStoreId && params.currentStoreId && params.priorStoreId !== params.currentStoreId)) {
    violations.push(violation(
      "watchlist_comparator_mismatch",
      "hard_reject",
      "Watchlist alert comparator is not the same SKU/family/store context",
      { sameComparableFamily: params.sameComparableFamily, currentStoreId: params.currentStoreId, priorStoreId: params.priorStoreId },
      ["family_key", "store_id"],
    ));
  }
  if (params.currentPrice == null || params.priorPrice == null) {
    violations.push(violation(
      "missing_comparator",
      "warning",
      "Watchlist drop claim has missing price comparator",
      { currentPrice: params.currentPrice, priorPrice: params.priorPrice },
      ["currentPrice", "priorPrice"],
    ));
  } else {
    const actualDrop = (params.priorPrice - params.currentPrice) / params.priorPrice;
    if (actualDrop < minDrop || (params.claimedDropPercent != null && actualDrop <= 0)) {
      violations.push(violation(
        "watchlist_false_drop",
        "hard_reject",
        "Watchlist drop alert does not have an actual price drop",
        { currentPrice: params.currentPrice, priorPrice: params.priorPrice, actualDrop: round(actualDrop), claimedDropPercent: params.claimedDropPercent },
        ["currentPrice", "priorPrice", "claimedDropPercent"],
      ));
    }
  }
  return decision({
    feature: "watchlist_alert",
    entityId: params.entityId,
    retailerId: params.currentStoreId ?? null,
    violations,
    checkedAt: params.checkedAt,
  });
}

export function applyInvariantToRankingBoost(baseBoost: number, invariant: InvariantDecision): number {
  return invariant.rejected ? 0 : baseBoost;
}

export function safePromoBadgeAllowed(offer: OfferRow, badgeText: string | null): boolean {
  if (!badgeText) return true;
  const decision = evaluateOfferInvariants(offer, {
    feature: text(badgeText).toLowerCase().includes("sponzor") ? "sponsored" : "promo_badge",
  });
  return !decision.rejected;
}

export function applyInvariantToOfferUi<T extends {
  promoBadge?: string | null;
  promoBadgeType?: string | null;
  relevanceTag?: string | null;
  urgencyBadgeLabel?: string | null;
  urgencyScoreComponent?: number;
}>(card: T, invariant: InvariantDecision): T {
  if (!invariant.rejected) return card;
  return {
    ...card,
    promoBadge: null,
    promoBadgeType: null,
    relevanceTag: null,
    urgencyBadgeLabel: null,
    urgencyScoreComponent: 0,
  };
}

export function routeInvariantReject(decisionValue: InvariantDecision): InvariantRejectQueueItem | null {
  if (!decisionValue.rejected) return null;
  const top = [...decisionValue.violations].sort((a, b) => severityRank(b.severity) - severityRank(a.severity))[0];
  if (!top) return null;
  return {
    entityId: decisionValue.entityId,
    feature: decisionValue.feature,
    retailerId: decisionValue.audit.retailerId,
    importBatchId: decisionValue.audit.importBatchId,
    risk: top.severity === "critical" ? "critical" : "high",
    invariant: top.code,
    reason: top.message,
    decision: decisionValue,
  };
}

export function detectInvariantRejectDrift(items: InvariantDecision[]): InvariantDriftSnapshot[] {
  const groups = new Map<string, InvariantDecision[]>();
  for (const item of items) {
    const key = `${item.audit.retailerId ?? "unknown"}|${item.feature}`;
    const list = groups.get(key) ?? [];
    list.push(item);
    groups.set(key, list);
  }
  return [...groups.entries()].map(([key, values]) => {
    const [retailerId, feature] = key.split("|") as [string, InvariantFeature];
    const rejectRatio = values.filter((item) => item.rejected).length / values.length;
    const alert =
      values.length >= 10 && rejectRatio >= 0.3
        ? "retailer_reject_spike"
        : values.length >= 10 && rejectRatio >= 0.18
          ? "model_regression_suspected"
          : "none";
    return {
      retailerId,
      feature,
      sampleCount: values.length,
      rejectRatio: round(rejectRatio),
      alert,
      version: ABSURD_INFERENCE_GUARDRAIL_VERSION,
    };
  });
}

export function offerHasCheaperClaim(offer: OfferRow): boolean {
  const presentation = resolveDisplayPriceModel(offer);
  return Boolean(presentation.hasDiscount || text(offer.promo_type).toLowerCase() !== "standard_offer");
}
