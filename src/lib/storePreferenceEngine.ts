import { resolveDisplayPriceModel } from "@/domain/offers/priceModel";
import type { OfferRow } from "@/lib/offerDisplay";
import type { HomepageRankAudit, RankedHomepageOffer } from "@/lib/homepageRelevance";

export const STORE_PREFERENCE_ENGINE_VERSION = "bod54-ai-store-preference-v1";

export type StorePreferenceSignalType =
  | "click"
  | "detail_open"
  | "add_to_cart"
  | "cart_retained_item"
  | "export"
  | "watchlist_save"
  | "planner_accept"
  | "repeated_weekly_usage"
  | "dismissed_alternative_store"
  | "sponsored_impression";

export type StorePreferenceConfidence = "none" | "weak" | "medium" | "strong";
export type StorePreferenceOverrideMode = "pin" | "mute" | "temporary" | "reset";

export type StorePreferenceSignal = {
  storeId: string | number | null;
  type: StorePreferenceSignalType;
  happenedAt: string;
  weight?: number;
  source?: string | null;
  offerId?: string | number | null;
  engagementId?: string | null;
  sponsored?: boolean;
};

export type StorePreferenceOverride = {
  storeId: string | null;
  mode: StorePreferenceOverrideMode;
  createdAt: string;
  expiresAt?: string | null;
  reason?: string | null;
};

export type StoreAffinityScore = {
  storeId: string;
  score: number;
  rawScore: number;
  decayedScore: number;
  signalCount: number;
  confidence: StorePreferenceConfidence;
  lastSignalAt: string | null;
  reasons: string[];
  evidence: Array<{
    type: StorePreferenceSignalType;
    weight: number;
    decay: number;
    contribution: number;
    happenedAt: string;
  }>;
};

export type StorePreferenceProfile = {
  viewerKey: string | null;
  preferredStoreId: string | null;
  confidence: StorePreferenceConfidence;
  scores: StoreAffinityScore[];
  mutedStoreIds: string[];
  override: StorePreferenceOverride | null;
  audit: {
    version: string;
    generatedAt: string;
    sourceSignalCount: number;
    ignoredSignalCount: number;
    decayHalfLifeDays: number;
    mergeProvenance: string[];
    antiAbuseFlags: string[];
    explanation: string | null;
  };
};

export type StorePreferenceRankingDecision = {
  storeId: string | null;
  boost: number;
  confidence: StorePreferenceConfidence;
  guardrailApplied: boolean;
  explanation: string[];
  version: string;
};

const SIGNAL_WEIGHTS: Record<StorePreferenceSignalType, number> = {
  click: 4,
  detail_open: 7,
  add_to_cart: 18,
  cart_retained_item: 24,
  export: 36,
  watchlist_save: 22,
  planner_accept: 28,
  repeated_weekly_usage: 30,
  dismissed_alternative_store: -20,
  sponsored_impression: 0,
};

const DECAY_HALF_LIFE_DAYS = 35;
const MAX_SIGNALS = 500;

const STORE_ALIASES = new Map<string, string>([
  ["kaufland cz", "kaufland"],
  ["kaufland_cz", "kaufland"],
  ["lidl cz", "lidl"],
  ["lidl_cz", "lidl"],
  ["tesco cz", "tesco"],
  ["tesco_cz", "tesco"],
  ["albert cz", "albert"],
  ["albert_cz", "albert"],
]);

function normalizeStoreId(value: string | number | null | undefined): string | null {
  if (value == null) return null;
  const text = String(value).trim().toLowerCase().replace(/\s+/g, " ");
  if (!text) return null;
  return STORE_ALIASES.get(text) ?? text;
}

function daysBetween(now: Date, then: string): number {
  const ts = new Date(then).getTime();
  if (!Number.isFinite(ts)) return DECAY_HALF_LIFE_DAYS * 4;
  return Math.max(0, (now.getTime() - ts) / (1000 * 60 * 60 * 24));
}

function decayMultiplier(now: Date, happenedAt: string): number {
  return Math.pow(0.5, daysBetween(now, happenedAt) / DECAY_HALF_LIFE_DAYS);
}

function confidenceFor(score: number, signalCount: number): StorePreferenceConfidence {
  if (score >= 82 && signalCount >= 5) return "strong";
  if (score >= 46 && signalCount >= 3) return "medium";
  if (score >= 16 && signalCount >= 2) return "weak";
  return "none";
}

function rankBoostForConfidence(confidence: StorePreferenceConfidence, score: number): number {
  if (confidence === "strong") return Math.min(34, 18 + score * 0.12);
  if (confidence === "medium") return Math.min(22, 10 + score * 0.08);
  if (confidence === "weak") return Math.min(10, 4 + score * 0.04);
  return 0;
}

function isOverrideActive(override: StorePreferenceOverride | null, now: Date): boolean {
  if (!override) return false;
  if (!override.expiresAt) return true;
  const expires = new Date(override.expiresAt).getTime();
  return !Number.isFinite(expires) || expires > now.getTime();
}

function detectRapidClickSpam(signals: StorePreferenceSignal[]): Set<string> {
  const byStore = new Map<string, number[]>();
  for (const signal of signals) {
    const store = normalizeStoreId(signal.storeId);
    if (!store) continue;
    if (signal.type !== "click" && signal.type !== "detail_open") continue;
    const ts = new Date(signal.happenedAt).getTime();
    if (!Number.isFinite(ts)) continue;
    const arr = byStore.get(store) ?? [];
    arr.push(ts);
    byStore.set(store, arr);
  }
  const spamStores = new Set<string>();
  for (const [store, times] of byStore.entries()) {
    times.sort((a, b) => a - b);
    for (let index = 0; index < times.length; index += 1) {
      const windowEnd = times[index] + 60_000;
      const count = times.filter((time) => time >= times[index] && time <= windowEnd).length;
      if (count >= 8) spamStores.add(store);
    }
  }
  return spamStores;
}

export function buildStorePreferenceProfile(params: {
  viewerKey?: string | null;
  signals: StorePreferenceSignal[];
  overrides?: StorePreferenceOverride[];
  mergeProvenance?: string[];
  now?: Date;
}): StorePreferenceProfile {
  const now = params.now ?? new Date();
  const activeOverrides = (params.overrides ?? []).filter((override) => isOverrideActive(override, now));
  const resetOverride = activeOverrides.find((override) => override.mode === "reset");
  const mutedStoreIds = activeOverrides
    .filter((override) => override.mode === "mute")
    .map((override) => normalizeStoreId(override.storeId))
    .filter((value): value is string => value != null);
  const pinned = activeOverrides.find((override) => override.mode === "pin" || override.mode === "temporary") ?? null;

  if (resetOverride) {
    return {
      viewerKey: params.viewerKey ?? null,
      preferredStoreId: null,
      confidence: "none",
      scores: [],
      mutedStoreIds,
      override: resetOverride,
      audit: {
        version: STORE_PREFERENCE_ENGINE_VERSION,
        generatedAt: now.toISOString(),
        sourceSignalCount: params.signals.length,
        ignoredSignalCount: params.signals.length,
        decayHalfLifeDays: DECAY_HALF_LIFE_DAYS,
        mergeProvenance: params.mergeProvenance ?? [],
        antiAbuseFlags: ["explicit_reset"],
        explanation: null,
      },
    };
  }

  const rapidSpamStores = detectRapidClickSpam(params.signals);
  const buckets = new Map<string, StoreAffinityScore>();
  let ignoredSignalCount = 0;

  for (const signal of params.signals.slice(0, MAX_SIGNALS)) {
    const storeId = normalizeStoreId(signal.storeId);
    if (!storeId || mutedStoreIds.includes(storeId)) {
      ignoredSignalCount += 1;
      continue;
    }
    if (signal.sponsored && (signal.type === "sponsored_impression" || signal.type === "click")) {
      ignoredSignalCount += 1;
      continue;
    }
    if (rapidSpamStores.has(storeId) && (signal.type === "click" || signal.type === "detail_open")) {
      ignoredSignalCount += 1;
      continue;
    }

    const baseWeight = signal.weight ?? SIGNAL_WEIGHTS[signal.type];
    if (baseWeight === 0) {
      ignoredSignalCount += 1;
      continue;
    }
    const decay = decayMultiplier(now, signal.happenedAt);
    const contribution = baseWeight * decay;
    const existing = buckets.get(storeId) ?? {
      storeId,
      score: 0,
      rawScore: 0,
      decayedScore: 0,
      signalCount: 0,
      confidence: "none" as StorePreferenceConfidence,
      lastSignalAt: null,
      reasons: [],
      evidence: [],
    };

    existing.rawScore += baseWeight;
    existing.decayedScore += contribution;
    existing.signalCount += 1;
    existing.lastSignalAt =
      !existing.lastSignalAt || signal.happenedAt > existing.lastSignalAt
        ? signal.happenedAt
        : existing.lastSignalAt;
    existing.evidence.push({
      type: signal.type,
      weight: baseWeight,
      decay: Number(decay.toFixed(4)),
      contribution: Number(contribution.toFixed(3)),
      happenedAt: signal.happenedAt,
    });
    if (!existing.reasons.includes(signal.type)) existing.reasons.push(signal.type);
    buckets.set(storeId, existing);
  }

  const scores = [...buckets.values()]
    .map((score) => {
      const bounded = Math.max(0, score.decayedScore);
      const confidence = confidenceFor(bounded, score.signalCount);
      return {
        ...score,
        score: Number(bounded.toFixed(3)),
        rawScore: Number(score.rawScore.toFixed(3)),
        decayedScore: Number(score.decayedScore.toFixed(3)),
        confidence,
        evidence: score.evidence.slice(0, 16),
      };
    })
    .filter((score) => score.score > 0)
    .sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      return a.storeId.localeCompare(b.storeId, "cs");
    });

  const pinnedStore = normalizeStoreId(pinned?.storeId ?? null);
  const top = pinnedStore
    ? scores.find((score) => score.storeId === pinnedStore) ?? {
        storeId: pinnedStore,
        score: 100,
        rawScore: 100,
        decayedScore: 100,
        signalCount: 1,
        confidence: "strong" as StorePreferenceConfidence,
        lastSignalAt: pinned?.createdAt ?? now.toISOString(),
        reasons: ["explicit_override"],
        evidence: [],
      }
    : scores[0] ?? null;
  const preferredStoreId = top && top.confidence !== "none" ? top.storeId : null;
  const confidence = pinnedStore ? "strong" : top?.confidence ?? "none";

  return {
    viewerKey: params.viewerKey ?? null,
    preferredStoreId,
    confidence,
    scores,
    mutedStoreIds,
    override: pinned ?? null,
    audit: {
      version: STORE_PREFERENCE_ENGINE_VERSION,
      generatedAt: now.toISOString(),
      sourceSignalCount: params.signals.length,
      ignoredSignalCount,
      decayHalfLifeDays: DECAY_HALF_LIFE_DAYS,
      mergeProvenance: params.mergeProvenance ?? [],
      antiAbuseFlags: [
        ...[...rapidSpamStores].map((store) => `rapid_click_spam:${store}`),
        ...(mutedStoreIds.length > 0 ? ["muted_chain"] : []),
        ...(pinnedStore ? ["explicit_override"] : []),
      ],
      explanation: preferredStoreId
        ? explainStorePreference({ preferredStoreId, confidence, scores })
        : null,
    },
  };
}

export function mergeStorePreferenceSignals(params: {
  guestSignals: StorePreferenceSignal[];
  userSignals: StorePreferenceSignal[];
  guestSessionId: string | null;
  userId: string | null;
}): { signals: StorePreferenceSignal[]; provenance: string[] } {
  const seen = new Set<string>();
  const signals: StorePreferenceSignal[] = [];
  for (const signal of [...params.userSignals, ...params.guestSignals]) {
    const key = [
      normalizeStoreId(signal.storeId),
      signal.type,
      signal.happenedAt,
      signal.offerId ?? "",
      signal.engagementId ?? "",
    ].join("|");
    if (seen.has(key)) continue;
    seen.add(key);
    signals.push(signal);
  }
  return {
    signals,
    provenance: [
      params.userId ? `user:${params.userId}` : "user:none",
      params.guestSessionId ? `guest:${params.guestSessionId}` : "guest:none",
      `deduped:${seen.size}`,
    ],
  };
}

export function explainStorePreference(profile: Pick<StorePreferenceProfile, "preferredStoreId" | "confidence" | "scores">): string | null {
  if (!profile.preferredStoreId) return null;
  const score = profile.scores.find((item) => item.storeId === profile.preferredStoreId);
  if (!score) return `Preferovany obchod ${profile.preferredStoreId} je nastaven rucne.`;
  const strongest = score.evidence.slice(0, 3).map((item) => item.type).join(", ");
  return `${profile.preferredStoreId} ma ${profile.confidence} afinitu diky signalum: ${strongest || score.reasons.join(", ")}.`;
}

function cheapestByComparableStore(entries: RankedHomepageOffer[], offer: OfferRow): number | null {
  const key = offer.product_family_key ?? offer.comparable_group_key ?? offer.subcategory ?? offer.category ?? null;
  if (!key) return null;
  let best: number | null = null;
  for (const entry of entries) {
    const other = entry.offer;
    const otherKey = other.product_family_key ?? other.comparable_group_key ?? other.subcategory ?? other.category ?? null;
    if (otherKey !== key) continue;
    const price = resolveDisplayPriceModel(other).effectivePrice;
    if (price == null) continue;
    best = best == null ? price : Math.min(best, price);
  }
  return best;
}

export function storePreferenceDecision(
  offer: OfferRow,
  profile: StorePreferenceProfile,
  allRanked: RankedHomepageOffer[] = [],
): StorePreferenceRankingDecision {
  const storeId = normalizeStoreId(offer.store_id);
  if (!storeId || !profile.preferredStoreId || storeId !== profile.preferredStoreId) {
    return {
      storeId,
      boost: 0,
      confidence: profile.confidence,
      guardrailApplied: false,
      explanation: [],
      version: STORE_PREFERENCE_ENGINE_VERSION,
    };
  }
  if (profile.mutedStoreIds.includes(storeId)) {
    return {
      storeId,
      boost: 0,
      confidence: "none",
      guardrailApplied: true,
      explanation: ["store_muted_by_user"],
      version: STORE_PREFERENCE_ENGINE_VERSION,
    };
  }
  const score = profile.scores.find((item) => item.storeId === storeId);
  let boost = rankBoostForConfidence(profile.confidence, score?.score ?? 100);
  let guardrailApplied = false;
  const currentPrice = resolveDisplayPriceModel(offer).effectivePrice;
  const cheapest = allRanked.length > 0 ? cheapestByComparableStore(allRanked, offer) : null;
  if (currentPrice != null && cheapest != null && currentPrice > cheapest * 1.08) {
    boost = Math.min(boost, 6);
    guardrailApplied = true;
  }

  return {
    storeId,
    boost: Number(boost.toFixed(3)),
    confidence: profile.confidence,
    guardrailApplied,
    explanation: [
      profile.audit.explanation ?? "store_preference",
      guardrailApplied ? "cheapest_truth_guardrail_capped_boost" : "soft_rank_boost",
    ],
    version: STORE_PREFERENCE_ENGINE_VERSION,
  };
}

export function applyStorePreferenceToHomepageRanking(
  ranked: RankedHomepageOffer[],
  profile: StorePreferenceProfile,
): RankedHomepageOffer[] {
  return ranked.map((entry) => {
    const decision = storePreferenceDecision(entry.offer, profile, ranked);
    if (decision.boost <= 0 && decision.explanation.length === 0) return entry;
    const audit: HomepageRankAudit = {
      ...entry.audit,
      storePreferenceBoost: (entry.audit.storePreferenceBoost ?? 0) + decision.boost,
      storePreferenceConfidence: decision.confidence,
      storePreferenceSource: profile.override ? `override:${profile.override.mode}` : "behavioral_affinity",
      storePreferenceExplanation: decision.explanation,
      storePreferenceGuardrailApplied: decision.guardrailApplied,
      reasons: [...new Set([...entry.audit.reasons, "store_preference"])],
    };
    return {
      ...entry,
      rankScore: entry.rankScore + decision.boost,
      audit,
    };
  });
}

export function resolvePreferredStoreForPlanner(profile: StorePreferenceProfile): {
  preferredStoreId: string | null;
  confidence: StorePreferenceConfidence;
  explanation: string | null;
} {
  if (profile.confidence === "none" || profile.confidence === "weak") {
    return { preferredStoreId: null, confidence: profile.confidence, explanation: profile.audit.explanation };
  }
  return {
    preferredStoreId: profile.preferredStoreId,
    confidence: profile.confidence,
    explanation: profile.audit.explanation,
  };
}

export function resolveExportDefaultStore(profile: StorePreferenceProfile): {
  storeId: string | null;
  lockSplit: false;
  explanation: string | null;
} {
  return {
    storeId: profile.confidence === "strong" || profile.confidence === "medium" ? profile.preferredStoreId : null,
    lockSplit: false,
    explanation: profile.audit.explanation,
  };
}

export function summarizeStorePreferenceAnalytics(profiles: StorePreferenceProfile[]) {
  const distribution = new Map<string, number>();
  let strongProfiles = 0;
  let mutedProfiles = 0;
  for (const profile of profiles) {
    if (profile.preferredStoreId) {
      distribution.set(profile.preferredStoreId, (distribution.get(profile.preferredStoreId) ?? 0) + 1);
    }
    if (profile.confidence === "strong") strongProfiles += 1;
    if (profile.mutedStoreIds.length > 0) mutedProfiles += 1;
  }
  const sorted = [...distribution.entries()].sort((a, b) => b[1] - a[1]);
  const total = profiles.length || 1;
  const topShare = (sorted[0]?.[1] ?? 0) / total;
  return {
    profileCount: profiles.length,
    preferenceDistribution: sorted,
    strongProfiles,
    mutedProfiles,
    dominanceWarnings: topShare > 0.72 ? [`store_dominance_drift:${sorted[0]?.[0]}`] : [],
    overfittingRisk: topShare > 0.72 ? "high" : topShare > 0.5 ? "medium" : "low",
    version: STORE_PREFERENCE_ENGINE_VERSION,
  };
}
