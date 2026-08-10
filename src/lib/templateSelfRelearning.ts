import type { ApprovedPatternMemory } from "@/lib/humanApprovedMemory";
import type { RetailerOcrTemplate } from "@/lib/ocrRescuePricing";

export const TEMPLATE_SELF_RELEARNING_VERSION = "bod61-template-self-relearning-v1";

export type TemplateBranchKey = {
  retailerId: string;
  country: "CZ" | "SK" | string;
  format: "hypermarket" | "express" | "standard" | string;
};

export type TemplateLineageNode = {
  id: string;
  templateId: string;
  version: string;
  parentTemplateId?: string | null;
  branch: TemplateBranchKey;
  status: "shadow" | "recovery" | "baseline" | "reinforced" | "rolled_back" | "historical";
  createdAt: string;
  promotedAt?: string | null;
  confidencePrior: number;
  oldTemplateWeight: number;
  driftSensitivity: number;
  redesignFrequencyScore: number;
  notes: string[];
};

export type WeeklyTemplateEvidence = {
  weekId: string;
  observedAt: string;
  branch: TemplateBranchKey;
  templateId: string;
  successfulPairings: number;
  failedPairings: number;
  staleZones: string[];
  falseWatchlistCandidates: number;
  ocrRejects: number;
  adminCorrections: number;
  ocrPrecision: number;
  confidenceAverage: number;
  zoneHits: Record<string, number>;
  priceBoxCoordinates: Array<{ zoneId: string; x: number; y: number; width: number; height: number }>;
  promoBadgeRegions: string[];
  fontAnchors: Record<string, number>;
};

export type AdminCorrectionFeedback = {
  id: string;
  branch: TemplateBranchKey;
  templateId: string;
  correctedAt: string;
  kind: "geometry" | "semantic_zone" | "pairing_exception" | "stale_region_suppression";
  zoneId: string;
  payload: Record<string, unknown>;
};

export type ReplayCorpusVersion = {
  id: string;
  templateId: string;
  branch: TemplateBranchKey;
  createdAt: string;
  sampled: boolean;
  priority: "high" | "medium" | "low";
  successfulPairingIds: string[];
  failedPairingIds: string[];
  staleZones: string[];
  falseWatchlistCandidateIds: string[];
};

export type RecoveryKpiSnapshot = {
  weekId: string;
  templateId: string;
  branch: TemplateBranchKey;
  rejectRate: number;
  adminCorrections: number;
  watchlistMuteHours: number;
  ocrRescuePrecision: number;
  confidence: number;
  mutedFeatures: Array<"ocr_rescue" | "promo_badges" | "watchlist_alerts" | "urgency_ranking" | "planner_pricing">;
};

export type RecoveryLearningState = {
  lineage: TemplateLineageNode[];
  activeTemplates: RetailerOcrTemplate[];
  zonePriors: Record<string, number>;
  ocrDensityMaps: Record<string, number>;
  fontAnchors: Record<string, number>;
  priceBoxPriors: Record<string, { x: number; y: number; width: number; height: number; confidence: number }>;
  promoZoneMemory: Record<string, number>;
  replayCorpus: ReplayCorpusVersion[];
  corrections: AdminCorrectionFeedback[];
  confidenceHistory: RecoveryKpiSnapshot[];
  approvedMemory: ApprovedPatternMemory[];
  asyncJobs: Array<{ id: string; type: "weekly_reinforcement" | "shadow_replay" | "prune_dead_zones"; retailerId: string; templateId: string; status: "queued" }>;
};

export type BaselinePromotionInput = {
  candidate: RetailerOcrTemplate;
  branch: TemplateBranchKey;
  parentTemplateId: string;
  nowIso: string;
  shadowReplayPassed: boolean;
  invariantClean: boolean;
  falsePositiveRate: number;
  riskyRetailer: boolean;
  adminSignoff?: { approvedBy: string; approvedAt: string } | null;
  oldTemplates?: RetailerOcrTemplate[];
};

function norm(value: unknown): string {
  return String(value ?? "").trim().toLowerCase();
}

function branchId(branch: TemplateBranchKey): string {
  return [branch.retailerId, branch.country, branch.format].map(norm).join("|");
}

function clamp(value: number, min = 0, max = 1): number {
  return Number(Math.max(min, Math.min(max, value)).toFixed(3));
}

function sameBranch(a: TemplateBranchKey, b: TemplateBranchKey): boolean {
  return branchId(a) === branchId(b);
}

function weightedAverage(a: number, b: number, bWeight: number): number {
  return clamp(a * (1 - bWeight) + b * bWeight);
}

export function promoteRecoveryTemplate(input: BaselinePromotionInput): { promoted: boolean; reasons: string[]; state: RecoveryLearningState } {
  const reasons: string[] = [];
  if (!input.shadowReplayPassed) reasons.push("shadow_replay_not_passed");
  if (!input.invariantClean) reasons.push("invariant_not_clean");
  if (input.falsePositiveRate > 0.08) reasons.push("false_positive_rate_too_high");
  if (input.riskyRetailer && !input.adminSignoff) reasons.push("risky_retailer_missing_admin_signoff");

  const promoted = reasons.length === 0;
  const node: TemplateLineageNode = {
    id: `lineage:${input.candidate.id}`,
    templateId: input.candidate.id,
    version: input.candidate.version,
    parentTemplateId: input.parentTemplateId,
    branch: input.branch,
    status: promoted ? "baseline" : "shadow",
    createdAt: input.nowIso,
    promotedAt: promoted ? input.nowIso : null,
    confidencePrior: promoted ? clamp(Math.min(0.86, input.candidate.confidence)) : clamp(input.candidate.confidence * 0.6),
    oldTemplateWeight: promoted ? 0.18 : 1,
    driftSensitivity: promoted ? 0.28 : 0.55,
    redesignFrequencyScore: 0.1,
    notes: promoted ? ["baseline_promoted_after_recovery_gates"] : reasons,
  };
  const historical = (input.oldTemplates ?? []).map((template): TemplateLineageNode => ({
    id: `lineage:${template.id}`,
    templateId: template.id,
    version: template.version,
    branch: input.branch,
    status: "historical",
    createdAt: template.validFrom,
    confidencePrior: clamp(template.confidence * 0.35),
    oldTemplateWeight: 0.18,
    driftSensitivity: 0.28,
    redesignFrequencyScore: 0.1,
    notes: ["old_template_decayed_historical_replay_only"],
  }));

  return {
    promoted,
    reasons,
    state: {
      lineage: [...historical, node],
      activeTemplates: promoted ? [{ ...input.candidate, active: true, confidence: node.confidencePrior }] : [],
      zonePriors: {},
      ocrDensityMaps: {},
      fontAnchors: {},
      priceBoxPriors: {},
      promoZoneMemory: {},
      replayCorpus: [],
      corrections: [],
      confidenceHistory: [],
      approvedMemory: [],
      asyncJobs: [],
    },
  };
}

export function ingestCorrectionFeedback(state: RecoveryLearningState, correction: AdminCorrectionFeedback): RecoveryLearningState {
  const zoneKey = `${branchId(correction.branch)}:${correction.zoneId}`;
  const next: RecoveryLearningState = {
    ...state,
    corrections: [...state.corrections, correction],
    zonePriors: { ...state.zonePriors },
    promoZoneMemory: { ...state.promoZoneMemory },
  };
  if (correction.kind === "geometry") next.zonePriors[zoneKey] = clamp((next.zonePriors[zoneKey] ?? 0.45) + 0.14);
  if (correction.kind === "semantic_zone") next.promoZoneMemory[zoneKey] = clamp((next.promoZoneMemory[zoneKey] ?? 0.4) + 0.12);
  if (correction.kind === "pairing_exception") next.zonePriors[zoneKey] = clamp((next.zonePriors[zoneKey] ?? 0.45) + 0.08);
  if (correction.kind === "stale_region_suppression") next.zonePriors[zoneKey] = 0;
  return next;
}

export function reinforceTemplateWeek(state: RecoveryLearningState, evidence: WeeklyTemplateEvidence): RecoveryLearningState {
  const current = state.lineage.find((node) => node.templateId === evidence.templateId && sameBranch(node.branch, evidence.branch));
  if (!current || !["baseline", "reinforced"].includes(current.status)) return state;

  const total = Math.max(1, evidence.successfulPairings + evidence.failedPairings);
  const rejectRate = clamp(evidence.failedPairings / total);
  const branchPrefix = branchId(evidence.branch);
  const correctionPressure = Math.max(0, 1 - evidence.adminCorrections / 20);
  const safeConfidence = clamp(
    Math.min(
      0.94,
      current.confidencePrior + 0.025 + evidence.ocrPrecision * 0.035 + correctionPressure * 0.02 - rejectRate * 0.06,
    ),
  );

  const nextZonePriors = { ...state.zonePriors };
  for (const [zone, hits] of Object.entries(evidence.zoneHits)) {
    const key = `${branchPrefix}:${zone}`;
    nextZonePriors[key] = weightedAverage(nextZonePriors[key] ?? 0.45, clamp(hits / Math.max(1, evidence.successfulPairings)), 0.22);
  }
  for (const zone of evidence.staleZones) nextZonePriors[`${branchPrefix}:${zone}`] = 0;

  const nextPriceBoxPriors = { ...state.priceBoxPriors };
  for (const box of evidence.priceBoxCoordinates) {
    const key = `${branchPrefix}:${box.zoneId}`;
    const old = nextPriceBoxPriors[key];
    nextPriceBoxPriors[key] = old
      ? {
          x: Math.round(old.x * 0.75 + box.x * 0.25),
          y: Math.round(old.y * 0.75 + box.y * 0.25),
          width: Math.round(old.width * 0.75 + box.width * 0.25),
          height: Math.round(old.height * 0.75 + box.height * 0.25),
          confidence: clamp(old.confidence + 0.05),
        }
      : { ...box, confidence: 0.58 };
  }

  const nextFontAnchors = { ...state.fontAnchors };
  for (const [fontKey, value] of Object.entries(evidence.fontAnchors)) {
    nextFontAnchors[`${branchPrefix}:${fontKey}`] = weightedAverage(nextFontAnchors[`${branchPrefix}:${fontKey}`] ?? value, value, 0.3);
  }

  const nextPromoZoneMemory = { ...state.promoZoneMemory };
  for (const zone of evidence.promoBadgeRegions) {
    const key = `${branchPrefix}:${zone}`;
    nextPromoZoneMemory[key] = clamp((nextPromoZoneMemory[key] ?? 0.42) + 0.08);
  }

  const corpus: ReplayCorpusVersion = {
    id: `corpus:${evidence.templateId}:${evidence.weekId}`,
    templateId: evidence.templateId,
    branch: evidence.branch,
    createdAt: evidence.observedAt,
    sampled: true,
    priority: rejectRate > 0.12 || evidence.falseWatchlistCandidates > 0 ? "high" : "medium",
    successfulPairingIds: Array.from({ length: Math.min(50, evidence.successfulPairings) }, (_, index) => `${evidence.weekId}:ok:${index}`),
    failedPairingIds: Array.from({ length: Math.min(50, evidence.failedPairings) }, (_, index) => `${evidence.weekId}:fail:${index}`),
    staleZones: evidence.staleZones,
    falseWatchlistCandidateIds: Array.from({ length: Math.min(20, evidence.falseWatchlistCandidates) }, (_, index) => `${evidence.weekId}:watchlist:false:${index}`),
  };

  const previousKpi = state.confidenceHistory.filter((item) => item.templateId === evidence.templateId && sameBranch(item.branch, evidence.branch)).at(-1);
  const mutedFeatures = featureReactivationStatus({
    rejectRate,
    confidence: safeConfidence,
    ocrRescuePrecision: evidence.ocrPrecision,
    falseWatchlistCandidates: evidence.falseWatchlistCandidates,
    adminCorrections: evidence.adminCorrections,
    previous: previousKpi,
  });
  const kpi: RecoveryKpiSnapshot = {
    weekId: evidence.weekId,
    templateId: evidence.templateId,
    branch: evidence.branch,
    rejectRate,
    adminCorrections: evidence.adminCorrections,
    watchlistMuteHours: mutedFeatures.includes("watchlist_alerts") ? 168 : 0,
    ocrRescuePrecision: evidence.ocrPrecision,
    confidence: safeConfidence,
    mutedFeatures,
  };

  return {
    ...state,
    lineage: state.lineage.map((node) => node.templateId === evidence.templateId && sameBranch(node.branch, evidence.branch)
      ? {
          ...node,
          status: "reinforced",
          confidencePrior: safeConfidence,
          oldTemplateWeight: clamp(node.oldTemplateWeight * 0.55),
          driftSensitivity: recalibratedDriftSensitivity(node.driftSensitivity, rejectRate),
          notes: [...node.notes, `reinforced:${evidence.weekId}`],
        }
      : node),
    zonePriors: nextZonePriors,
    ocrDensityMaps: {
      ...state.ocrDensityMaps,
      [`${branchPrefix}:${evidence.weekId}`]: clamp(evidence.successfulPairings / total),
    },
    fontAnchors: nextFontAnchors,
    priceBoxPriors: nextPriceBoxPriors,
    promoZoneMemory: nextPromoZoneMemory,
    replayCorpus: [...state.replayCorpus, corpus],
    confidenceHistory: [...state.confidenceHistory, kpi],
    asyncJobs: [
      ...state.asyncJobs,
      { id: `job:${evidence.templateId}:${evidence.weekId}:reinforce`, type: "weekly_reinforcement", retailerId: evidence.branch.retailerId, templateId: evidence.templateId, status: "queued" },
      { id: `job:${evidence.templateId}:${evidence.weekId}:replay`, type: "shadow_replay", retailerId: evidence.branch.retailerId, templateId: evidence.templateId, status: "queued" },
    ],
  };
}

function recalibratedDriftSensitivity(previous: number, rejectRate: number): number {
  if (rejectRate < 0.08) return clamp(previous * 0.72, 0.16, 0.7);
  return clamp(previous + rejectRate * 0.2, 0.16, 0.7);
}

function featureReactivationStatus(params: {
  rejectRate: number;
  confidence: number;
  ocrRescuePrecision: number;
  falseWatchlistCandidates: number;
  adminCorrections: number;
  previous?: RecoveryKpiSnapshot;
}): RecoveryKpiSnapshot["mutedFeatures"] {
  const muted = new Set<RecoveryKpiSnapshot["mutedFeatures"][number]>();
  if (params.confidence < 0.86 || params.ocrRescuePrecision < 0.9 || params.rejectRate > 0.08) muted.add("ocr_rescue");
  if (params.confidence < 0.84) muted.add("promo_badges");
  if (params.falseWatchlistCandidates > 0 || params.rejectRate > 0.05 || params.confidence < 0.88) muted.add("watchlist_alerts");
  if (params.confidence < 0.87) muted.add("urgency_ranking");
  if (params.confidence < 0.89 || params.ocrRescuePrecision < 0.92) muted.add("planner_pricing");
  if (params.previous && params.adminCorrections >= params.previous.adminCorrections) muted.add("planner_pricing");
  return [...muted];
}

export function migrateApprovedMemory(params: {
  memories: ApprovedPatternMemory[];
  fromTemplateVersion: string;
  toTemplateVersion: string;
  compatibleFingerprintHashes: string[];
}): ApprovedPatternMemory[] {
  const compatible = new Set(params.compatibleFingerprintHashes);
  return params.memories.map((memory) => {
    if (memory.retailerTemplateVersion !== params.fromTemplateVersion) return memory;
    if (!compatible.has(memory.fingerprint.hash)) return { ...memory, status: "stale", confidencePrior: clamp(memory.confidencePrior * 0.35) };
    return {
      ...memory,
      retailerTemplateVersion: params.toTemplateVersion,
      parentPatternId: memory.parentPatternId ?? memory.id,
      confidencePrior: clamp(Math.min(0.88, memory.confidencePrior * 0.82)),
      version: memory.version + 1,
    };
  });
}

export function detectFalseRecovery(state: RecoveryLearningState, templateId: string): { falseRecovery: boolean; action: "none" | "rollback" | "shadow_branch_split" | "partial_relearn"; reasons: string[] } {
  const history = state.confidenceHistory.filter((item) => item.templateId === templateId).slice(-3);
  const reasons: string[] = [];
  if (history.length >= 2 && history.every((item) => item.rejectRate > 0.12)) reasons.push("reject_rate_still_high");
  if (history.length >= 2 && history.at(-1)!.adminCorrections >= history[0]!.adminCorrections) reasons.push("admin_workload_not_declining");
  if (history.length >= 2 && history.at(-1)!.ocrRescuePrecision <= history[0]!.ocrRescuePrecision) reasons.push("ocr_precision_not_improving");
  if (reasons.includes("reject_rate_still_high") && reasons.includes("admin_workload_not_declining")) return { falseRecovery: true, action: "rollback", reasons };
  if (reasons.length > 0) return { falseRecovery: true, action: "partial_relearn", reasons };
  return { falseRecovery: false, action: "none", reasons: [] };
}

export function rollbackFalseRecovery(state: RecoveryLearningState, templateId: string, nowIso: string): RecoveryLearningState {
  return {
    ...state,
    lineage: state.lineage.map((node) => node.templateId === templateId
      ? { ...node, status: "rolled_back", confidencePrior: clamp(node.confidencePrior * 0.4), promotedAt: node.promotedAt ?? nowIso, notes: [...node.notes, "false_recovery_rollback"] }
      : node),
    asyncJobs: [
      ...state.asyncJobs,
      { id: `job:${templateId}:rollback-shadow-split`, type: "shadow_replay", retailerId: state.lineage.find((node) => node.templateId === templateId)?.branch.retailerId ?? "unknown", templateId, status: "queued" },
    ],
  };
}

export function scoreRecoveryKpis(state: RecoveryLearningState, templateId: string) {
  const history = state.confidenceHistory.filter((item) => item.templateId === templateId);
  const first = history[0];
  const last = history.at(-1);
  return {
    rejectRateDown: !!first && !!last && last.rejectRate < first.rejectRate,
    adminCorrectionsDown: !!first && !!last && last.adminCorrections < first.adminCorrections,
    watchlistMuteTimeDown: !!first && !!last && last.watchlistMuteHours <= first.watchlistMuteHours,
    ocrRescuePrecisionUp: !!first && !!last && last.ocrRescuePrecision > first.ocrRescuePrecision,
    confidenceGradual: history.every((item, index) => index === 0 || item.confidence - history[index - 1]!.confidence <= 0.09),
    replayCorpusGrows: state.replayCorpus.filter((item) => item.templateId === templateId).length >= Math.max(1, history.length),
    asyncOnly: state.asyncJobs.every((job) => job.status === "queued"),
  };
}

export function activeBranchTemplates(state: RecoveryLearningState, branch: TemplateBranchKey): RetailerOcrTemplate[] {
  const activeIds = new Set(state.lineage.filter((node) => sameBranch(node.branch, branch) && ["baseline", "reinforced"].includes(node.status)).map((node) => node.templateId));
  return state.activeTemplates.filter((template) => activeIds.has(template.id));
}
