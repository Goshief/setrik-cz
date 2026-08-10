import {
  compareRankedHomepageOffers,
  type HomepageRankAudit,
  type RankedHomepageOffer,
} from "@/lib/homepageRelevance";
import type { OfferRow } from "@/lib/offerDisplay";

export const CTR_SELF_RANKING_VERSION = "bod55-ctr-self-ranking-v1";

export type SelfRankingEventType =
  | "impression"
  | "click"
  | "detail_open"
  | "add_to_cart"
  | "watchlist_add"
  | "export"
  | "share"
  | "planner_accept"
  | "long_dwell";

export type SelfRankingEvent = {
  offerId: string | number;
  eventType: SelfRankingEventType;
  happenedAt: string;
  position?: number | null;
  shelfKey?: string | null;
  category?: string | null;
  segment?: string | null;
  viewerKey?: string | null;
  sessionId?: string | null;
  sponsored?: boolean;
  synthetic?: boolean;
  bot?: boolean;
  source?: string | null;
};

export type SelfRankingScore = {
  offerId: string;
  shelfKey: string;
  category: string | null;
  impressions: number;
  validImpressions: number;
  clicks: number;
  weightedOutcomes: number;
  normalizedCtr: number;
  outcomeRate: number;
  learnedScore: number;
  confidence: number;
  sampleGuardrail: "cold_start" | "low_sample" | "ok";
  sponsoredOrganicBlocked: boolean;
  abuseFilteredEvents: number;
  lastSignalAt: string | null;
  explanation: string[];
};

export type SelfRankingModel = {
  version: string;
  generatedAt: string;
  status: "ready" | "fallback";
  scores: Map<string, SelfRankingScore>;
  audit: {
    eventCount: number;
    validEventCount: number;
    ignoredEventCount: number;
    windowDays: number;
    priorImpressions: number;
    priorCtr: number;
    decayHalfLifeDays: number;
    rolloutBucket: "shadow" | "active" | "holdout";
    rollbackVersion: string | null;
    outageReason: string | null;
  };
};

export type SelfRankingAnalytics = {
  scoredOffers: number;
  avgConfidence: number;
  sponsoredLeakageBlocked: number;
  abuseFilteredEvents: number;
  topUplifts: Array<{ offerId: string; learnedScore: number; confidence: number }>;
  regressionAlerts: string[];
  version: string;
};

const OUTCOME_WEIGHTS: Record<SelfRankingEventType, number> = {
  impression: 0,
  click: 1,
  detail_open: 1.7,
  add_to_cart: 5.8,
  watchlist_add: 4.8,
  export: 8,
  share: 3,
  planner_accept: 6.4,
  long_dwell: 2.2,
};

const POSITION_EXPOSURE: Record<number, number> = {
  0: 1.6,
  1: 1.38,
  2: 1.22,
  3: 1.1,
  4: 1.02,
};

const PRIOR_IMPRESSIONS = 42;
const PRIOR_CTR = 0.055;
const DECAY_HALF_LIFE_DAYS = 21;
const MIN_VALID_IMPRESSIONS = 24;
const MAX_EVENTS = 8000;

function offerId(value: string | number): string {
  return String(value);
}

function shelfKeyForEvent(event: Pick<SelfRankingEvent, "shelfKey" | "category">): string {
  return String(event.shelfKey ?? event.category ?? "homepage").trim().toLowerCase() || "homepage";
}

function shelfKeyForOffer(offer: OfferRow): string {
  return String(offer.category ?? "homepage").trim().toLowerCase() || "homepage";
}

function daysBetween(now: Date, happenedAt: string): number {
  const ts = new Date(happenedAt).getTime();
  if (!Number.isFinite(ts)) return DECAY_HALF_LIFE_DAYS * 4;
  return Math.max(0, (now.getTime() - ts) / 86_400_000);
}

function decay(now: Date, happenedAt: string): number {
  return Math.pow(0.5, daysBetween(now, happenedAt) / DECAY_HALF_LIFE_DAYS);
}

function positionCorrection(position: number | null | undefined): number {
  if (position == null || !Number.isFinite(Number(position))) return 1;
  const index = Math.max(0, Math.floor(Number(position)));
  return POSITION_EXPOSURE[index] ?? Math.max(0.72, 1 - Math.min(0.28, index * 0.018));
}

function isBotLike(event: SelfRankingEvent): boolean {
  const source = String(event.source ?? "").toLowerCase();
  return event.bot === true || event.synthetic === true || source.includes("bot") || source.includes("qa") || source.includes("monitor");
}

function rapidRepeatKeys(events: SelfRankingEvent[]): Set<string> {
  const byViewerOffer = new Map<string, number[]>();
  for (const event of events) {
    if (event.eventType === "impression") continue;
    const viewer = event.viewerKey ?? event.sessionId;
    if (!viewer) continue;
    const key = `${viewer}|${offerId(event.offerId)}|${event.eventType}`;
    const ts = new Date(event.happenedAt).getTime();
    if (!Number.isFinite(ts)) continue;
    const arr = byViewerOffer.get(key) ?? [];
    arr.push(ts);
    byViewerOffer.set(key, arr);
  }
  const blocked = new Set<string>();
  for (const [key, times] of byViewerOffer.entries()) {
    times.sort((a, b) => a - b);
    for (let index = 0; index < times.length; index += 1) {
      const end = times[index] + 90_000;
      if (times.filter((time) => time >= times[index] && time <= end).length >= 6) {
        blocked.add(key);
      }
    }
  }
  return blocked;
}

export function buildCtrSelfRankingModel(params: {
  events: SelfRankingEvent[];
  now?: Date;
  analyticsAvailable?: boolean;
  rollbackVersion?: string | null;
  rolloutBucket?: "shadow" | "active" | "holdout";
}): SelfRankingModel {
  const now = params.now ?? new Date();
  if (params.analyticsAvailable === false) {
    return {
      version: CTR_SELF_RANKING_VERSION,
      generatedAt: now.toISOString(),
      status: "fallback",
      scores: new Map(),
      audit: {
        eventCount: params.events.length,
        validEventCount: 0,
        ignoredEventCount: params.events.length,
        windowDays: 60,
        priorImpressions: PRIOR_IMPRESSIONS,
        priorCtr: PRIOR_CTR,
        decayHalfLifeDays: DECAY_HALF_LIFE_DAYS,
        rolloutBucket: params.rolloutBucket ?? "active",
        rollbackVersion: params.rollbackVersion ?? null,
        outageReason: "analytics_unavailable",
      },
    };
  }

  const repeated = rapidRepeatKeys(params.events.slice(0, MAX_EVENTS));
  const buckets = new Map<string, {
    offerId: string;
    shelfKey: string;
    category: string | null;
    impressions: number;
    validImpressions: number;
    clicks: number;
    weightedOutcomes: number;
    abuseFilteredEvents: number;
    sponsoredOrganicBlocked: boolean;
    lastSignalAt: string | null;
    outcomeTypes: Set<string>;
  }>();
  let ignoredEventCount = 0;

  for (const event of params.events.slice(0, MAX_EVENTS)) {
    const id = offerId(event.offerId);
    const viewer = event.viewerKey ?? event.sessionId ?? "anonymous";
    const rapidKey = `${viewer}|${id}|${event.eventType}`;
    const shelfKey = shelfKeyForEvent(event);
    const key = `${shelfKey}|${id}`;
    const bucket = buckets.get(key) ?? {
      offerId: id,
      shelfKey,
      category: event.category ?? null,
      impressions: 0,
      validImpressions: 0,
      clicks: 0,
      weightedOutcomes: 0,
      abuseFilteredEvents: 0,
      sponsoredOrganicBlocked: false,
      lastSignalAt: null,
      outcomeTypes: new Set<string>(),
    };

    if (isBotLike(event) || repeated.has(rapidKey)) {
      bucket.abuseFilteredEvents += 1;
      ignoredEventCount += 1;
      buckets.set(key, bucket);
      continue;
    }
    if (event.sponsored === true && event.eventType !== "impression") {
      bucket.sponsoredOrganicBlocked = true;
      ignoredEventCount += 1;
      buckets.set(key, bucket);
      continue;
    }

    const d = decay(now, event.happenedAt);
    const exposure = positionCorrection(event.position);
    if (event.eventType === "impression") {
      bucket.impressions += 1;
      bucket.validImpressions += d / exposure;
    } else {
      if (event.eventType === "click") bucket.clicks += 1;
      bucket.weightedOutcomes += OUTCOME_WEIGHTS[event.eventType] * d;
      bucket.outcomeTypes.add(event.eventType);
    }
    bucket.lastSignalAt =
      !bucket.lastSignalAt || event.happenedAt > bucket.lastSignalAt
        ? event.happenedAt
        : bucket.lastSignalAt;
    buckets.set(key, bucket);
  }

  const scores = new Map<string, SelfRankingScore>();
  for (const bucket of buckets.values()) {
    const posteriorClicks = bucket.clicks + PRIOR_CTR * PRIOR_IMPRESSIONS;
    const posteriorImpressions = bucket.validImpressions + PRIOR_IMPRESSIONS;
    const normalizedCtr = posteriorClicks / Math.max(1, posteriorImpressions);
    const outcomeRate = (bucket.weightedOutcomes + PRIOR_CTR * PRIOR_IMPRESSIONS) / Math.max(1, posteriorImpressions);
    const sampleRatio = Math.min(1, bucket.validImpressions / MIN_VALID_IMPRESSIONS);
    const confidence = Math.min(0.96, Math.max(0.05, sampleRatio * (bucket.outcomeTypes.size >= 2 ? 1 : 0.72)));
    const sampleGuardrail =
      bucket.validImpressions <= 0
        ? "cold_start"
        : bucket.validImpressions < MIN_VALID_IMPRESSIONS
          ? "low_sample"
          : "ok";
    const lastSignalAgeDays = bucket.lastSignalAt == null ? DECAY_HALF_LIFE_DAYS * 4 : daysBetween(now, bucket.lastSignalAt);
    const freshnessFactor = lastSignalAgeDays > 28 ? Math.max(0.18, Math.pow(0.5, (lastSignalAgeDays - 28) / 14)) : 1;
    const rawScore = (normalizedCtr - PRIOR_CTR) * 85 + outcomeRate * 11;
    const learnedScore = Math.max(-16, Math.min(42, rawScore * confidence * freshnessFactor));
    const explanation = [
      `ctr:${normalizedCtr.toFixed(3)}`,
      `outcome_rate:${outcomeRate.toFixed(3)}`,
      `confidence:${confidence.toFixed(2)}`,
      sampleGuardrail,
      bucket.sponsoredOrganicBlocked ? "sponsored_leakage_blocked" : "organic_only",
      freshnessFactor < 1 ? `freshness_decay:${freshnessFactor.toFixed(2)}` : "fresh",
      bucket.abuseFilteredEvents > 0 ? `abuse_filtered:${bucket.abuseFilteredEvents}` : "abuse_clear",
      ...[...bucket.outcomeTypes].slice(0, 5).map((type) => `signal:${type}`),
    ];
    scores.set(`${bucket.shelfKey}|${bucket.offerId}`, {
      offerId: bucket.offerId,
      shelfKey: bucket.shelfKey,
      category: bucket.category,
      impressions: bucket.impressions,
      validImpressions: Number(bucket.validImpressions.toFixed(3)),
      clicks: bucket.clicks,
      weightedOutcomes: Number(bucket.weightedOutcomes.toFixed(3)),
      normalizedCtr: Number(normalizedCtr.toFixed(5)),
      outcomeRate: Number(outcomeRate.toFixed(5)),
      learnedScore: Number(learnedScore.toFixed(3)),
      confidence: Number(confidence.toFixed(3)),
      sampleGuardrail,
      sponsoredOrganicBlocked: bucket.sponsoredOrganicBlocked,
      abuseFilteredEvents: bucket.abuseFilteredEvents,
      lastSignalAt: bucket.lastSignalAt,
      explanation,
    });
  }

  return {
    version: CTR_SELF_RANKING_VERSION,
    generatedAt: now.toISOString(),
    status: "ready",
    scores,
    audit: {
      eventCount: params.events.length,
      validEventCount: params.events.slice(0, MAX_EVENTS).length - ignoredEventCount,
      ignoredEventCount,
      windowDays: 60,
      priorImpressions: PRIOR_IMPRESSIONS,
      priorCtr: PRIOR_CTR,
      decayHalfLifeDays: DECAY_HALF_LIFE_DAYS,
      rolloutBucket: params.rolloutBucket ?? "active",
      rollbackVersion: params.rollbackVersion ?? null,
      outageReason: null,
    },
  };
}

function lookupScore(model: SelfRankingModel, offer: OfferRow): SelfRankingScore | null {
  const id = offerId(offer.id);
  return (
    model.scores.get(`${shelfKeyForOffer(offer)}|${id}`) ??
    model.scores.get(`homepage|${id}`) ??
    null
  );
}

export function applyCtrSelfRanking(
  ranked: RankedHomepageOffer[],
  model: SelfRankingModel,
): RankedHomepageOffer[] {
  if (model.status !== "ready" || model.audit.rolloutBucket === "holdout") return ranked;
  return ranked
    .map((entry) => {
      const score = lookupScore(model, entry.offer);
      if (!score) return entry;
      const activePromo = !entry.offer.valid_to || String(entry.offer.valid_to) >= new Date(model.generatedAt).toISOString().slice(0, 10);
      const expiryFactor = activePromo ? 1 : 0.15;
      const uplift = Number((score.learnedScore * expiryFactor).toFixed(3));
      const audit: HomepageRankAudit = {
        ...entry.audit,
        selfRankingBoost: uplift,
        selfRankingConfidence: score.confidence,
        selfRankingVersion: model.version,
        selfRankingExplanation: score.explanation,
        selfRankingSampleGuardrail: score.sampleGuardrail,
        selfRankingSponsoredLeakageBlocked: score.sponsoredOrganicBlocked,
        reasons: [...new Set([...entry.audit.reasons, uplift > 0 ? "self_ranking_uplift" : "self_ranking_observed"])],
      };
      return {
        ...entry,
        rankScore: entry.rankScore + uplift,
        audit,
      };
    })
    .sort(compareRankedHomepageOffers);
}

export function explainSelfRanking(model: SelfRankingModel, offerIdValue: string | number) {
  const id = offerId(offerIdValue);
  const score = [...model.scores.values()].find((item) => item.offerId === id) ?? null;
  return {
    offerId: id,
    version: model.version,
    status: model.status,
    score,
    rollbackVersion: model.audit.rollbackVersion,
    fallbackReason: model.audit.outageReason,
  };
}

export function summarizeSelfRankingAnalytics(model: SelfRankingModel): SelfRankingAnalytics {
  const values = [...model.scores.values()];
  const avgConfidence =
    values.length === 0 ? 0 : values.reduce((sum, score) => sum + score.confidence, 0) / values.length;
  return {
    scoredOffers: values.length,
    avgConfidence: Number(avgConfidence.toFixed(3)),
    sponsoredLeakageBlocked: values.filter((score) => score.sponsoredOrganicBlocked).length,
    abuseFilteredEvents: values.reduce((sum, score) => sum + score.abuseFilteredEvents, 0),
    topUplifts: values
      .slice()
      .sort((a, b) => b.learnedScore - a.learnedScore)
      .slice(0, 10)
      .map((score) => ({
        offerId: score.offerId,
        learnedScore: score.learnedScore,
        confidence: score.confidence,
      })),
    regressionAlerts: model.status === "fallback" ? ["analytics_outage_fallback"] : [],
    version: model.version,
  };
}
