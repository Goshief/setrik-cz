import { evaluateBundleInvariant, evaluateOfferInvariants, type InvariantDecision } from "@/lib/absurdInferenceGuardrails";
import { resolveConfidenceDecision, type ConfidenceDecision, type ConfidenceFeature } from "@/lib/confidenceGovernance";
import type { OfferRow } from "@/lib/offerDisplay";

export const HUMAN_APPROVED_MEMORY_VERSION = "bod58-human-approved-memory-v1";

export type MemoryFeature = "pricing" | "ocr_pairing" | "promo_badge" | "family_alias" | "taxonomy";
export type MemoryStatus = "candidate" | "pending_second_review" | "approved" | "disabled" | "rolled_back" | "stale";
export type ScopeKind = "retailer" | "provider" | "category" | "promo_type" | "country" | "campaign";
export type MemoryRisk = "low" | "medium" | "high" | "critical";

export type PatternFingerprint = {
  retailerId: string | null;
  providerId: string | null;
  promoPhraseKey: string;
  ocrGeometryKey: string;
  skuFamilyKey: string | null;
  importProviderKey: string | null;
  unitFormatKey: string | null;
  locale: string;
  promoTemplateFamily: string;
  quantityTemplate: string;
  categoryKey: string | null;
  country: string | null;
  hash: string;
};

export type PatternScope = {
  retailerId?: string | null;
  providerId?: string | null;
  categoryKey?: string | null;
  promoType?: string | null;
  country?: string | null;
  campaignKey?: string | null;
};

export type PatternApproval = {
  approvedBy: string;
  approvedAt: string;
  reason: string;
  sourceCaseId: string;
  linkedRejectedAlternativeIds: string[];
  auditComment?: string | null;
  secondApprovedBy?: string | null;
  secondApprovedAt?: string | null;
};

export type ApprovedPatternMemory = {
  id: string;
  feature: MemoryFeature;
  status: MemoryStatus;
  fingerprint: PatternFingerprint;
  scope: PatternScope;
  approval: PatternApproval;
  confidencePrior: number;
  similarityThreshold: number;
  expiresAt: string;
  decayHalfLifeDays: number;
  retailerTemplateVersion: string;
  effect: Record<string, unknown>;
  successEvidence: {
    attempts: number;
    successes: number;
    invariantRejects: number;
    mismatchRate: number;
    lastMatchedAt?: string | null;
  };
  version: number;
  parentPatternId?: string | null;
  createdAt: string;
  disabledAt?: string | null;
  disabledBy?: string | null;
  rollbackOf?: string | null;
};

export type PatternSourceCase = {
  id: string;
  retailerId?: string | null;
  providerId?: string | null;
  promoPhrase?: string | null;
  ocrGeometry?: {
    columns?: number;
    priceNearHeadline?: boolean;
    headlineYBucket?: "top" | "middle" | "bottom";
    blockShape?: string | null;
  } | null;
  skuFamilyKey?: string | null;
  importProviderKey?: string | null;
  unitFormat?: string | null;
  locale?: string | null;
  promoType?: string | null;
  categoryKey?: string | null;
  country?: string | null;
  campaignKey?: string | null;
  quantity?: {
    paid?: number | null;
    total?: number | null;
    free?: number | null;
  } | null;
  templateVersion?: string | null;
  observedAt?: string | null;
};

export type PatternMatchDecision = {
  matched: boolean;
  pattern: ApprovedPatternMemory | null;
  similarity: number;
  confidence: ConfidenceDecision;
  invariant: InvariantDecision | null;
  appliedEffect: Record<string, unknown> | null;
  reasons: string[];
  audit: {
    memoryVersion: string;
    checkedAt: string;
    scannedPatterns: number;
    bounded: boolean;
    lineagePatternId: string | null;
    truthLayerWrite: "none";
  };
};

export type BlastRadiusPreview = {
  sourceCaseId: string;
  candidateFingerprint: PatternFingerprint;
  affectedFutureCount: number;
  affectedRetailers: string[];
  affectedPromoTypes: string[];
  affectedProviderIds: string[];
  riskScore: number;
  risk: MemoryRisk;
  falsePositiveReasons: string[];
  expectedMatches: Array<{ id: string; similarity: number; retailerId: string | null; promoType: string | null }>;
};

export type ReplayValidationResult = {
  patternId: string;
  checkedCount: number;
  falsePositiveCount: number;
  falseNegativeCount: number;
  invariantViolationCount: number;
  upliftDelta: number;
  passed: boolean;
  descendantsToReplay: string[];
};

export type LineageEvent = {
  patternId: string;
  type: "approval" | "future_match" | "invariant_reject" | "stale_warning" | "rollback" | "successor";
  at: string;
  actor?: string | null;
  caseId?: string | null;
  details: Record<string, unknown>;
};

function norm(value: unknown): string {
  return String(value ?? "")
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\s+/g, " ");
}

function key(value: unknown): string | null {
  const normalized = norm(value);
  return normalized ? normalized : null;
}

function hashText(input: string): string {
  let hash = 0x811c9dc5;
  for (let index = 0; index < input.length; index += 1) {
    hash ^= input.charCodeAt(index);
    hash = Math.imul(hash, 0x01000193);
  }
  return `pm_${(hash >>> 0).toString(16).padStart(8, "0")}`;
}

function promoTemplateFamily(phrase: string | null, promoType?: string | null): string {
  const text = norm(phrase);
  if (/\b\d+\s*\+\s*\d+\b/.test(text) || text.includes("zdarma")) return "x_plus_y_free";
  if (/%/.test(text) || text.includes("sleva")) return "percent_discount";
  if (text.includes("mega cena")) return "retailer_headline_price_branch";
  return key(promoType) ?? "generic";
}

function quantityTemplate(source: PatternSourceCase): string {
  const q = source.quantity;
  if (!q) return "quantity_unknown";
  const paid = q.paid ?? null;
  const total = q.total ?? null;
  const free = q.free ?? null;
  return `paid:${paid ?? "?"}|total:${total ?? "?"}|free:${free ?? "?"}`;
}

function ocrGeometryKey(source: PatternSourceCase): string {
  const g = source.ocrGeometry;
  if (!g) return "geometry_unknown";
  return [
    `cols:${g.columns ?? "?"}`,
    `near:${g.priceNearHeadline === true ? "y" : g.priceNearHeadline === false ? "n" : "?"}`,
    `y:${g.headlineYBucket ?? "?"}`,
    `shape:${key(g.blockShape) ?? "?"}`,
  ].join("|");
}

export function generatePatternFingerprint(source: PatternSourceCase): PatternFingerprint {
  const fingerprint = {
    retailerId: key(source.retailerId),
    providerId: key(source.providerId),
    promoPhraseKey: key(source.promoPhrase) ?? "phrase_unknown",
    ocrGeometryKey: ocrGeometryKey(source),
    skuFamilyKey: key(source.skuFamilyKey),
    importProviderKey: key(source.importProviderKey),
    unitFormatKey: key(source.unitFormat),
    locale: key(source.locale) ?? "cs-cz",
    promoTemplateFamily: promoTemplateFamily(source.promoPhrase ?? null, source.promoType),
    quantityTemplate: quantityTemplate(source),
    categoryKey: key(source.categoryKey),
    country: key(source.country) ?? "cz",
  };
  return {
    ...fingerprint,
    hash: hashText(JSON.stringify(fingerprint)),
  };
}

function daysBetween(a: string, b: string): number {
  const left = new Date(a).getTime();
  const right = new Date(b).getTime();
  if (!Number.isFinite(left) || !Number.isFinite(right)) return 999;
  return Math.max(0, (right - left) / 86_400_000);
}

function confidenceDecay(pattern: ApprovedPatternMemory, nowIso: string): number {
  const days = daysBetween(pattern.createdAt, nowIso);
  const halfLife = Math.max(1, pattern.decayHalfLifeDays);
  return Math.max(0.35, Math.pow(0.5, days / halfLife));
}

function scopeMatches(scope: PatternScope, source: PatternSourceCase): string[] {
  const reasons: string[] = [];
  if (scope.retailerId != null && key(source.retailerId) !== key(scope.retailerId)) reasons.push("retailer_scope_mismatch");
  if (scope.providerId != null && key(source.providerId) !== key(scope.providerId)) reasons.push("provider_scope_mismatch");
  if (scope.categoryKey != null && key(source.categoryKey) !== key(scope.categoryKey)) reasons.push("category_scope_mismatch");
  if (scope.promoType != null && key(source.promoType) !== key(scope.promoType)) reasons.push("promo_type_scope_mismatch");
  if (scope.country != null && key(source.country) !== key(scope.country)) reasons.push("country_scope_mismatch");
  if (scope.campaignKey != null && key(source.campaignKey) !== key(scope.campaignKey)) reasons.push("campaign_scope_mismatch");
  return reasons;
}

function similarity(pattern: ApprovedPatternMemory, incoming: PatternFingerprint): { score: number; reasons: string[] } {
  const checks: Array<[boolean, number, string]> = [
    [pattern.fingerprint.retailerId === incoming.retailerId, 0.22, "retailer"],
    [pattern.fingerprint.providerId === incoming.providerId, 0.08, "provider"],
    [pattern.fingerprint.promoTemplateFamily === incoming.promoTemplateFamily, 0.18, "promo_template"],
    [pattern.fingerprint.quantityTemplate === incoming.quantityTemplate, 0.14, "quantity"],
    [pattern.fingerprint.ocrGeometryKey === incoming.ocrGeometryKey, 0.12, "ocr_geometry"],
    [pattern.fingerprint.skuFamilyKey === incoming.skuFamilyKey, 0.1, "sku_family"],
    [pattern.fingerprint.unitFormatKey === incoming.unitFormatKey, 0.08, "unit_format"],
    [pattern.fingerprint.locale === incoming.locale, 0.04, "locale"],
    [pattern.fingerprint.country === incoming.country, 0.04, "country"],
  ];
  const score = checks.reduce((sum, [ok, weight]) => sum + (ok ? weight : 0), 0);
  return {
    score: Number(score.toFixed(3)),
    reasons: checks.filter(([ok]) => !ok).map(([, , reason]) => `${reason}_mismatch`),
  };
}

function specificity(pattern: ApprovedPatternMemory): number {
  return Object.values(pattern.scope).filter((value) => value != null && String(value).trim() !== "").length;
}

function patternAge(pattern: ApprovedPatternMemory): number {
  return new Date(pattern.createdAt).getTime() || 0;
}

function chooseBestPattern(candidates: Array<{ pattern: ApprovedPatternMemory; similarity: number }>) {
  return [...candidates].sort((a, b) =>
    specificity(b.pattern) - specificity(a.pattern) ||
    patternAge(b.pattern) - patternAge(a.pattern) ||
    b.similarity - a.similarity,
  )[0] ?? null;
}

export function approvePatternMemory(params: {
  source: PatternSourceCase;
  feature: MemoryFeature;
  approvedBy: string;
  reason: string;
  effect: Record<string, unknown>;
  scope?: PatternScope;
  linkedRejectedAlternativeIds?: string[];
  nowIso?: string;
  expiresAt?: string;
  confidencePrior?: number;
  risk?: MemoryRisk;
  secondApprovedBy?: string | null;
}): ApprovedPatternMemory {
  const nowIso = params.nowIso ?? new Date().toISOString();
  const fingerprint = generatePatternFingerprint(params.source);
  const scope = params.scope ?? {
    retailerId: key(params.source.retailerId),
    providerId: key(params.source.providerId),
    categoryKey: key(params.source.categoryKey),
    promoType: key(params.source.promoType),
    country: key(params.source.country) ?? "cz",
  };
  const idSalt = hashText(JSON.stringify({
    feature: params.feature,
    sourceCaseId: params.source.id,
    scope,
    effect: params.effect,
    approvedAt: nowIso,
  })).replace("pm_", "");
  const risk = params.risk ?? riskFromScope(params.scope ?? { retailerId: params.source.retailerId });
  const needsDual = risk === "high" || risk === "critical";
  return {
    id: `${fingerprint.hash}_${idSalt}_v1`,
    feature: params.feature,
    status: needsDual && !params.secondApprovedBy ? "pending_second_review" : "approved",
    fingerprint,
    scope,
    approval: {
      approvedBy: params.approvedBy,
      approvedAt: nowIso,
      reason: params.reason,
      sourceCaseId: params.source.id,
      linkedRejectedAlternativeIds: params.linkedRejectedAlternativeIds ?? [],
      secondApprovedBy: params.secondApprovedBy ?? null,
      secondApprovedAt: params.secondApprovedBy ? nowIso : null,
    },
    confidencePrior: Math.min(0.92, Math.max(0.55, params.confidencePrior ?? 0.82)),
    similarityThreshold: 0.82,
    expiresAt: params.expiresAt ?? new Date(new Date(nowIso).getTime() + 90 * 86_400_000).toISOString(),
    decayHalfLifeDays: 120,
    retailerTemplateVersion: params.source.templateVersion ?? "unknown",
    effect: params.effect,
    successEvidence: { attempts: 0, successes: 0, invariantRejects: 0, mismatchRate: 0 },
    version: 1,
    createdAt: nowIso,
  };
}

export function riskFromScope(scope: PatternScope): MemoryRisk {
  const broad = scope.retailerId == null || (scope.categoryKey == null && scope.promoType == null && scope.campaignKey == null);
  if (scope.retailerId == null) return "critical";
  if (broad) return "high";
  if (scope.categoryKey != null && scope.promoType != null) return "low";
  return "medium";
}

function confidenceFeature(feature: MemoryFeature): ConfidenceFeature {
  if (feature === "pricing" || feature === "ocr_pairing") return "pricing";
  if (feature === "family_alias") return "family_key";
  if (feature === "taxonomy") return "taxonomy";
  return "promo_badge";
}

export function matchApprovedPattern(params: {
  source: PatternSourceCase;
  patterns: ApprovedPatternMemory[];
  offer?: OfferRow | null;
  nowIso?: string;
  maxScan?: number;
}): PatternMatchDecision {
  const nowIso = params.nowIso ?? new Date().toISOString();
  const incoming = generatePatternFingerprint(params.source);
  const scanned = params.patterns.slice(0, params.maxScan ?? 250);
  const viable: Array<{ pattern: ApprovedPatternMemory; similarity: number }> = [];
  const reasons: string[] = [];

  for (const pattern of scanned) {
    if (pattern.status !== "approved") {
      reasons.push(`${pattern.id}:status_${pattern.status}`);
      continue;
    }
    if (new Date(pattern.expiresAt).getTime() <= new Date(nowIso).getTime()) {
      reasons.push(`${pattern.id}:expired`);
      continue;
    }
    const scopeMisses = scopeMatches(pattern.scope, params.source);
    if (scopeMisses.length > 0) {
      reasons.push(`${pattern.id}:${scopeMisses.join(",")}`);
      continue;
    }
    const sim = similarity(pattern, incoming);
    if (sim.score >= pattern.similarityThreshold) viable.push({ pattern, similarity: sim.score });
    else reasons.push(`${pattern.id}:similarity_${sim.score}`);
  }

  const best = chooseBestPattern(viable);
  if (!best) {
    return noMatch(scanned.length, reasons, nowIso);
  }

  const pattern = best.pattern;
  const decayedPrior = Number((pattern.confidencePrior * confidenceDecay(pattern, nowIso)).toFixed(3));
  const confidence = resolveConfidenceDecision({
    feature: confidenceFeature(pattern.feature),
    score: Math.min(0.93, Math.max(0.5, decayedPrior)),
    nowIso,
    evidence: {
      sourceCount: 3,
      sourceQuality: decayedPrior,
      historicalMatch: best.similarity,
      ocrAlignment: pattern.feature === "ocr_pairing" ? best.similarity : undefined,
      pricingConsistency: pattern.feature === "pricing" ? decayedPrior : undefined,
      sourceChain: ["human_approved_pattern_memory", pattern.id, pattern.approval.sourceCaseId],
      retailerId: incoming.retailerId,
      ruleVersion: HUMAN_APPROVED_MEMORY_VERSION,
      observedAt: nowIso,
    },
  });
  const invariant = validateEffectWithInvariants(pattern, params.offer ?? null);
  if (invariant?.rejected) {
    return {
      matched: false,
      pattern,
      similarity: best.similarity,
      confidence,
      invariant,
      appliedEffect: null,
      reasons: ["invariant_rejected_memory_effect", ...invariant.violations.map((item) => item.code)],
      audit: audit(scanned.length, nowIso, pattern.id),
    };
  }
  return {
    matched: true,
    pattern,
    similarity: best.similarity,
    confidence,
    invariant,
    appliedEffect: pattern.effect,
    reasons: ["valid_future_match", `specificity:${specificity(pattern)}`],
    audit: audit(scanned.length, nowIso, pattern.id),
  };
}

function noMatch(scannedPatterns: number, reasons: string[], nowIso: string): PatternMatchDecision {
  return {
    matched: false,
    pattern: null,
    similarity: 0,
    confidence: resolveConfidenceDecision({ feature: "promo_badge", score: null, nowIso }),
    invariant: null,
    appliedEffect: null,
    reasons,
    audit: audit(scannedPatterns, nowIso, null),
  };
}

function audit(scannedPatterns: number, checkedAt: string, lineagePatternId: string | null): PatternMatchDecision["audit"] {
  return {
    memoryVersion: HUMAN_APPROVED_MEMORY_VERSION,
    checkedAt,
    scannedPatterns,
    bounded: scannedPatterns <= 250,
    lineagePatternId,
    truthLayerWrite: "none",
  };
}

function validateEffectWithInvariants(pattern: ApprovedPatternMemory, offer: OfferRow | null): InvariantDecision | null {
  if (offer) {
    return evaluateOfferInvariants({ ...offer, ...pattern.effect }, { feature: pattern.feature === "ocr_pairing" ? "ocr_rescue" : "pricing" });
  }
  if (pattern.effect.claimedBundleTotal != null) {
    return evaluateBundleInvariant({
      entityId: pattern.id,
      retailerId: pattern.fingerprint.retailerId,
      claimedBundleTotal: Number(pattern.effect.claimedBundleTotal),
      equivalentSinglesTotal: pattern.effect.equivalentSinglesTotal == null ? null : Number(pattern.effect.equivalentSinglesTotal),
      promoLabel: String(pattern.effect.promoLabel ?? ""),
    });
  }
  return null;
}

export function simulateBlastRadius(params: {
  candidate: PatternSourceCase;
  futureCases: PatternSourceCase[];
  scope: PatternScope;
  similarityThreshold?: number;
}): BlastRadiusPreview {
  const candidateFingerprint = generatePatternFingerprint(params.candidate);
  const threshold = params.similarityThreshold ?? 0.82;
  const temporary = approvePatternMemory({
    source: params.candidate,
    feature: "promo_badge",
    approvedBy: "simulation",
    reason: "blast_radius_preview",
    effect: {},
    scope: params.scope,
    confidencePrior: 0.82,
    nowIso: params.candidate.observedAt ?? new Date().toISOString(),
  });
  temporary.similarityThreshold = threshold;
  const expectedMatches = params.futureCases
    .map((source) => {
      if (scopeMatches(params.scope, source).length > 0) return null;
      const sim = similarity(temporary, generatePatternFingerprint(source)).score;
      if (sim < threshold) return null;
      return { id: source.id, similarity: sim, retailerId: key(source.retailerId), promoType: key(source.promoType) };
    })
    .filter((item): item is NonNullable<typeof item> => item != null);
  const affectedRetailers = [...new Set(expectedMatches.map((item) => item.retailerId ?? "unknown"))];
  const affectedPromoTypes = [...new Set(expectedMatches.map((item) => item.promoType ?? "unknown"))];
  const affectedProviderIds = [...new Set(params.futureCases.filter((item) => expectedMatches.some((m) => m.id === item.id)).map((item) => key(item.providerId) ?? "unknown"))];
  const falsePositiveReasons = [
    affectedRetailers.length > 1 ? "multiple_retailers_in_scope" : null,
    riskFromScope(params.scope) === "high" || riskFromScope(params.scope) === "critical" ? "broad_scope_requires_dual_review" : null,
    expectedMatches.some((item) => item.similarity < 0.9) ? "near_threshold_matches_present" : null,
  ].filter((item): item is string => item != null);
  const riskScore = Math.min(1, expectedMatches.length / 30 + falsePositiveReasons.length * 0.22);
  return {
    sourceCaseId: params.candidate.id,
    candidateFingerprint,
    affectedFutureCount: expectedMatches.length,
    affectedRetailers,
    affectedPromoTypes,
    affectedProviderIds,
    riskScore: Number(riskScore.toFixed(3)),
    risk: riskScore >= 0.75 ? "critical" : riskScore >= 0.45 ? "high" : riskScore >= 0.2 ? "medium" : "low",
    falsePositiveReasons,
    expectedMatches,
  };
}

export function replayValidatePattern(params: {
  pattern: ApprovedPatternMemory;
  historicalCases: PatternSourceCase[];
  invariantDecisions?: Record<string, InvariantDecision>;
  expectedPositiveIds?: string[];
}): ReplayValidationResult {
  const expected = new Set(params.expectedPositiveIds ?? []);
  let falsePositiveCount = 0;
  let falseNegativeCount = 0;
  let invariantViolationCount = 0;
  let matched = 0;
  for (const source of params.historicalCases) {
    const decision = matchApprovedPattern({ source, patterns: [params.pattern], maxScan: 1, nowIso: params.pattern.createdAt });
    if (decision.matched) matched += 1;
    if (decision.matched && expected.size > 0 && !expected.has(source.id)) falsePositiveCount += 1;
    if (!decision.matched && expected.has(source.id)) falseNegativeCount += 1;
    if (params.invariantDecisions?.[source.id]?.rejected) invariantViolationCount += 1;
  }
  return {
    patternId: params.pattern.id,
    checkedCount: params.historicalCases.length,
    falsePositiveCount,
    falseNegativeCount,
    invariantViolationCount,
    upliftDelta: Number(Math.min(0.18, matched * 0.025).toFixed(3)),
    passed: falsePositiveCount === 0 && falseNegativeCount === 0 && invariantViolationCount === 0,
    descendantsToReplay: [],
  };
}

export function rollbackPattern(params: {
  pattern: ApprovedPatternMemory;
  rolledBackBy: string;
  reason: string;
  descendants?: Array<{ id: string; patternId: string; appliedEffect: Record<string, unknown> }>;
  nowIso?: string;
}): { pattern: ApprovedPatternMemory; replayFixes: Array<{ id: string; patternId: string; revertedEffect: Record<string, unknown> }>; event: LineageEvent } {
  const nowIso = params.nowIso ?? new Date().toISOString();
  return {
    pattern: {
      ...params.pattern,
      status: "rolled_back",
      disabledAt: nowIso,
      disabledBy: params.rolledBackBy,
      rollbackOf: params.pattern.id,
      confidencePrior: 0,
      successEvidence: { ...params.pattern.successEvidence, mismatchRate: 1 },
    },
    replayFixes: (params.descendants ?? []).map((item) => ({
      id: item.id,
      patternId: item.patternId,
      revertedEffect: item.appliedEffect,
    })),
    event: {
      patternId: params.pattern.id,
      type: "rollback",
      at: nowIso,
      actor: params.rolledBackBy,
      details: { reason: params.reason, descendants: params.descendants?.length ?? 0 },
    },
  };
}

export function detectPatternDrift(patterns: ApprovedPatternMemory[], nowIso: string): Array<ApprovedPatternMemory & { staleReason: string; decayedConfidence: number }> {
  return patterns
    .map((pattern) => ({
      ...pattern,
      decayedConfidence: Number((pattern.confidencePrior * confidenceDecay(pattern, nowIso)).toFixed(3)),
      staleReason:
        new Date(pattern.expiresAt).getTime() <= new Date(nowIso).getTime()
          ? "expired"
          : pattern.successEvidence.mismatchRate >= 0.25
            ? "mismatch_rate_spike"
            : pattern.retailerTemplateVersion === "unknown"
              ? "missing_template_version"
              : "",
    }))
    .filter((pattern) => pattern.staleReason !== "");
}

export function buildLineage(events: LineageEvent[], patternId: string): LineageEvent[] {
  return events
    .filter((event) => event.patternId === patternId || event.details.successorPatternId === patternId)
    .sort((a, b) => new Date(a.at).getTime() - new Date(b.at).getTime());
}

export function summarizePatternDebt(patterns: ApprovedPatternMemory[]) {
  return {
    repeatApprovalsAvoided: patterns.reduce((sum, pattern) => sum + pattern.successEvidence.successes, 0),
    stalePatterns: patterns.filter((pattern) => pattern.status === "stale" || pattern.successEvidence.mismatchRate >= 0.25).length,
    highFailureMemories: patterns.filter((pattern) => pattern.successEvidence.invariantRejects >= 2 || pattern.successEvidence.mismatchRate >= 0.3).map((pattern) => pattern.id),
    rollbackCandidates: patterns.filter((pattern) => pattern.successEvidence.invariantRejects > pattern.successEvidence.successes).map((pattern) => pattern.id),
  };
}
