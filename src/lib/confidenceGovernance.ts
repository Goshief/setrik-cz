export const CONFIDENCE_GOVERNANCE_VERSION = "bod56-confidence-governance-v1";

export type ConfidenceFeature =
  | "pricing"
  | "promo_badge"
  | "family_key"
  | "taxonomy"
  | "planner_meal"
  | "store_preference"
  | "self_ranking"
  | "watchlist_alert"
  | "self_healing_persistence";

export type ConfidenceBucket = "missing" | "low" | "medium" | "high" | "human_truth";
export type ConfidenceUiStrength = "hidden" | "weak" | "soft" | "strong";
export type ConfidenceDownstreamAction =
  | "hide"
  | "soft_ui"
  | "strong_ui"
  | "ranking_none"
  | "ranking_limited"
  | "ranking_full"
  | "admin_review"
  | "persist_allowed"
  | "watchlist_alert_allowed";

export type ConfidenceEvidence = {
  sourceCount?: number;
  sourceQuality?: number;
  historicalMatch?: number;
  ocrAlignment?: number;
  pricingConsistency?: number;
  taxonomyCertainty?: number;
  userBehaviorStrength?: number;
  modelAgreement?: number;
  humanApproved?: boolean;
  sourceChain?: string[];
  retailerId?: string | null;
  featureContext?: string | null;
  observedAt?: string | null;
  ruleVersion?: string | null;
};

export type ConfidenceDecision = {
  feature: ConfidenceFeature;
  score: number | null;
  bucket: ConfidenceBucket;
  uiStrength: ConfidenceUiStrength;
  uiLabel: "overeno" | "pravdepodobne" | "odhad" | "skryto" | "schvaleno_adminem";
  rankingMultiplier: number;
  actions: ConfidenceDownstreamAction[];
  adminReviewRequired: boolean;
  persistenceAllowed: boolean;
  watchlistAlertAllowed: boolean;
  failClosed: boolean;
  thresholdApplied: {
    strongUi: number;
    rankingFull: number;
    rankingLimited: number;
    persist: number;
    adminReviewBelow: number;
  };
  provenance: ConfidenceEvidence & {
    formula: string;
    computedAt: string;
    governanceVersion: string;
  };
};

export type ConfidenceReviewItem = {
  feature: ConfidenceFeature;
  entityId: string;
  risk: "low" | "medium" | "high";
  score: number | null;
  retailerId: string | null;
  reason: string;
  decision: ConfidenceDecision;
};

export type ConfidenceDriftSnapshot = {
  retailerId: string;
  feature: ConfidenceFeature;
  sampleCount: number;
  highRatio: number;
  lowRatio: number;
  alert: "none" | "suspicious_high_confidence" | "confidence_collapse";
  version: string;
};

const THRESHOLDS: Record<ConfidenceFeature, ConfidenceDecision["thresholdApplied"]> = {
  pricing: { strongUi: 0.95, rankingFull: 0.95, rankingLimited: 0.82, persist: 0.97, adminReviewBelow: 0.82 },
  promo_badge: { strongUi: 0.9, rankingFull: 0.94, rankingLimited: 0.7, persist: 0.96, adminReviewBelow: 0.7 },
  family_key: { strongUi: 0.9, rankingFull: 0.9, rankingLimited: 0.78, persist: 0.92, adminReviewBelow: 0.7 },
  taxonomy: { strongUi: 0.88, rankingFull: 0.88, rankingLimited: 0.7, persist: 0.92, adminReviewBelow: 0.62 },
  planner_meal: { strongUi: 0.82, rankingFull: 0.86, rankingLimited: 0.7, persist: 0.95, adminReviewBelow: 0.55 },
  store_preference: { strongUi: 0.86, rankingFull: 0.9, rankingLimited: 0.7, persist: 0.95, adminReviewBelow: 0.45 },
  self_ranking: { strongUi: 0.82, rankingFull: 0.86, rankingLimited: 0.6, persist: 0.92, adminReviewBelow: 0.35 },
  watchlist_alert: { strongUi: 0.9, rankingFull: 0.9, rankingLimited: 0.84, persist: 0.95, adminReviewBelow: 0.84 },
  self_healing_persistence: { strongUi: 0.9, rankingFull: 0.92, rankingLimited: 0.82, persist: 0.94, adminReviewBelow: 0.82 },
};

function clamp01(value: number): number {
  return Math.max(0, Math.min(1, value));
}

function n(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) return clamp01(value);
  if (typeof value === "string" && value.trim()) {
    const parsed = Number(value.trim().replace(",", "."));
    return Number.isFinite(parsed) ? clamp01(parsed) : null;
  }
  return null;
}

function ageDecay(observedAt: string | null | undefined): number {
  if (!observedAt) return 1;
  const ts = new Date(observedAt).getTime();
  if (!Number.isFinite(ts)) return 0.82;
  const days = Math.max(0, (Date.now() - ts) / 86_400_000);
  if (days <= 30) return 1;
  return Math.max(0.45, Math.pow(0.5, (days - 30) / 120));
}

export function scoreConfidenceFromEvidence(evidence: ConfidenceEvidence): number | null {
  if (evidence.humanApproved) return 1;
  const weighted: Array<[number | null, number]> = [
    [n(evidence.sourceQuality), 0.2],
    [n(evidence.historicalMatch), 0.16],
    [n(evidence.ocrAlignment), 0.14],
    [n(evidence.pricingConsistency), 0.18],
    [n(evidence.taxonomyCertainty), 0.12],
    [n(evidence.userBehaviorStrength), 0.12],
    [n(evidence.modelAgreement), 0.08],
  ];
  const present = weighted.filter((entry): entry is [number, number] => entry[0] != null);
  if (present.length === 0) return null;
  const base = present.reduce((sum, [value, weight]) => sum + value * weight, 0) /
    present.reduce((sum, [, weight]) => sum + weight, 0);
  const sourceCount = Math.max(0, Math.min(5, evidence.sourceCount ?? present.length));
  const sourceBonus = Math.min(0.08, sourceCount * 0.016);
  const score = clamp01((base + sourceBonus) * ageDecay(evidence.observedAt));
  return Number(score.toFixed(3));
}

function bucketFor(score: number | null, humanApproved?: boolean): ConfidenceBucket {
  if (humanApproved) return "human_truth";
  if (score == null) return "missing";
  if (score >= 0.95) return "high";
  if (score >= 0.7) return "medium";
  return "low";
}

export function resolveConfidenceDecision(params: {
  feature: ConfidenceFeature;
  evidence?: ConfidenceEvidence;
  score?: number | null;
  nowIso?: string;
}): ConfidenceDecision {
  const evidence = params.evidence ?? {};
  const score = params.score == null ? scoreConfidenceFromEvidence(evidence) : n(params.score);
  const threshold = THRESHOLDS[params.feature];
  const bucket = bucketFor(score, evidence.humanApproved);
  const failClosed = score == null || score < threshold.adminReviewBelow;
  const actions: ConfidenceDownstreamAction[] = [];
  let uiStrength: ConfidenceUiStrength = "hidden";
  let uiLabel: ConfidenceDecision["uiLabel"] = "skryto";

  if (evidence.humanApproved) {
    uiStrength = "strong";
    uiLabel = "schvaleno_adminem";
    actions.push("strong_ui", "ranking_full", "persist_allowed", "watchlist_alert_allowed");
  } else if (score == null) {
    actions.push("hide", "ranking_none", "admin_review");
  } else if (score >= threshold.strongUi) {
    uiStrength = "strong";
    uiLabel = "overeno";
    actions.push("strong_ui");
  } else if (score >= threshold.rankingLimited) {
    uiStrength = "soft";
    uiLabel = "pravdepodobne";
    actions.push("soft_ui");
  } else if (score >= threshold.adminReviewBelow) {
    uiStrength = "weak";
    uiLabel = "odhad";
    actions.push("soft_ui", "admin_review");
  } else {
    actions.push("hide", "ranking_none", "admin_review");
  }

  if (!actions.includes("ranking_none")) {
    if ((score ?? 0) >= threshold.rankingFull) actions.push("ranking_full");
    else if ((score ?? 0) >= threshold.rankingLimited) actions.push("ranking_limited");
    else actions.push("ranking_none");
  }
  if ((score ?? 0) >= threshold.persist || evidence.humanApproved) actions.push("persist_allowed");
  if (params.feature === "watchlist_alert" && ((score ?? 0) >= threshold.rankingLimited || evidence.humanApproved)) {
    actions.push("watchlist_alert_allowed");
  }
  const rankingMultiplier = actions.includes("ranking_full")
    ? 1
    : actions.includes("ranking_limited")
      ? Number(Math.max(0.15, Math.min(0.72, (score ?? 0) * 0.72)).toFixed(3))
      : 0;

  return {
    feature: params.feature,
    score,
    bucket,
    uiStrength,
    uiLabel,
    rankingMultiplier,
    actions: [...new Set(actions)],
    adminReviewRequired: actions.includes("admin_review"),
    persistenceAllowed: actions.includes("persist_allowed"),
    watchlistAlertAllowed: actions.includes("watchlist_alert_allowed"),
    failClosed,
    thresholdApplied: threshold,
    provenance: {
      ...evidence,
      formula: "weighted_evidence_average_with_source_bonus_and_time_decay",
      computedAt: params.nowIso ?? new Date().toISOString(),
      governanceVersion: CONFIDENCE_GOVERNANCE_VERSION,
    },
  };
}

export function applyConfidenceToRankingBoost(baseBoost: number, decision: ConfidenceDecision): number {
  return Number((baseBoost * decision.rankingMultiplier).toFixed(3));
}

export function routeConfidenceReview(params: {
  entityId: string;
  decision: ConfidenceDecision;
}): ConfidenceReviewItem | null {
  if (!params.decision.adminReviewRequired) return null;
  const score = params.decision.score;
  const risk = score == null || score < 0.55 ? "high" : score < 0.7 ? "medium" : "low";
  return {
    feature: params.decision.feature,
    entityId: params.entityId,
    risk,
    score,
    retailerId: params.decision.provenance.retailerId ?? null,
    reason: params.decision.failClosed ? "confidence_fail_closed" : "confidence_optional_review",
    decision: params.decision,
  };
}

export function applyHumanApproval(decision: ConfidenceDecision, params: { approvedAt?: string; reviewer?: string | null }): ConfidenceDecision {
  return resolveConfidenceDecision({
    feature: decision.feature,
    score: 1,
    evidence: {
      ...decision.provenance,
      humanApproved: true,
      sourceChain: [...(decision.provenance.sourceChain ?? []), `human:${params.reviewer ?? "admin"}`],
      observedAt: params.approvedAt ?? new Date().toISOString(),
      ruleVersion: `${decision.provenance.governanceVersion}:human_override`,
    },
    nowIso: params.approvedAt,
  });
}

export function mergeConfidenceDecisions(decisions: ConfidenceDecision[]): ConfidenceDecision {
  if (decisions.length === 0) {
    return resolveConfidenceDecision({ feature: "taxonomy", score: null });
  }
  if (decisions.length === 1) return decisions[0]!;
  const feature = decisions[0]!.feature;
  const sorted = [...decisions].sort((a, b) => (b.score ?? -1) - (a.score ?? -1));
  const top = sorted[0]!;
  const second = sorted[1]!;
  const agreementPenalty =
    top.score != null && second.score != null && Math.abs(top.score - second.score) > 0.22 ? 0.08 : 0;
  const score = Math.max(0, Math.min(1, (top.score ?? 0) * 0.68 + (second.score ?? 0) * 0.32 - agreementPenalty));
  return resolveConfidenceDecision({
    feature,
    score,
    evidence: {
      sourceCount: decisions.length,
      sourceQuality: score,
      sourceChain: decisions.flatMap((decision) => decision.provenance.sourceChain ?? [decision.provenance.ruleVersion ?? decision.feature]),
      ruleVersion: CONFIDENCE_GOVERNANCE_VERSION,
    },
  });
}

export function detectConfidenceDrift(items: Array<{
  retailerId: string | null;
  feature: ConfidenceFeature;
  decision: ConfidenceDecision;
}>): ConfidenceDriftSnapshot[] {
  const groups = new Map<string, Array<ConfidenceDecision>>();
  for (const item of items) {
    const key = `${item.retailerId ?? "unknown"}|${item.feature}`;
    const list = groups.get(key) ?? [];
    list.push(item.decision);
    groups.set(key, list);
  }
  return [...groups.entries()].map(([key, decisions]) => {
    const [retailerId, feature] = key.split("|") as [string, ConfidenceFeature];
    const highRatio = decisions.filter((decision) => decision.bucket === "high" || decision.bucket === "human_truth").length / decisions.length;
    const lowRatio = decisions.filter((decision) => decision.bucket === "low" || decision.bucket === "missing").length / decisions.length;
    const alert =
      decisions.length >= 5 && highRatio > 0.95
        ? "suspicious_high_confidence"
        : decisions.length >= 5 && lowRatio > 0.55
          ? "confidence_collapse"
          : "none";
    return {
      retailerId,
      feature,
      sampleCount: decisions.length,
      highRatio: Number(highRatio.toFixed(3)),
      lowRatio: Number(lowRatio.toFixed(3)),
      alert,
      version: CONFIDENCE_GOVERNANCE_VERSION,
    };
  });
}
