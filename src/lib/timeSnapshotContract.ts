import { createHash } from "node:crypto";
import type { OfferRow } from "@/lib/offerDisplay";

export const TIME_SNAPSHOT_CONTRACT_VERSION = "bod77-time-snapshot-contract-v1";

export type SnapshotSurface =
  | "homepage"
  | "prehled"
  | "planner"
  | "watchlist"
  | "export"
  | "admin_preview"
  | "ranking";

export type TimeSnapshotBoundary = {
  surface: SnapshotSurface;
  snapshotId: string;
  feedSnapshotId: string;
  importBatchIds: string[];
  rankingSnapshotId: string | null;
  dataAsOfYmd: string;
  offerIds: string[];
  featureFlags: Record<string, unknown>;
  createdAt: string;
  mixedBatch: boolean;
  mixExplanation: string | null;
};

export type SnapshotDriftCheck = {
  ok: boolean;
  reason: "same_snapshot" | "explicit_mix" | "snapshot_mismatch" | "ranking_render_mismatch" | "pagination_drift";
  details: Record<string, unknown>;
};

export const SNAPSHOT_SURFACE_BOUNDARIES: Record<SnapshotSurface, string> = {
  homepage: "feedSnapshotId binds filtered homepage entries, ranking input, render and pagination",
  prehled: "feedSnapshotId binds public overview rows and card DTO render",
  planner: "plannerSessionSnapshot must reference the feed snapshot or explain a fresh recompute",
  watchlist: "watchlist alerts must reference a feed snapshot or declare newer-import alert context",
  export: "exportSnapshot must equal preview feedSnapshotId unless marked fresh recompute",
  admin_preview: "admin preview shows live snapshot context and whether it differs from public feed",
  ranking: "rankingSnapshotId is derived from exactly the render dataset plus ranking flags",
};

function stableJson(value: unknown): string {
  if (value === null || typeof value !== "object") return JSON.stringify(value);
  if (Array.isArray(value)) return `[${value.map((item) => stableJson(item)).join(",")}]`;
  return `{${Object.entries(value as Record<string, unknown>)
    .sort(([a], [b]) => a.localeCompare(b, "cs"))
    .map(([key, item]) => `${JSON.stringify(key)}:${stableJson(item)}`)
    .join(",")}}`;
}

function hash(value: unknown): string {
  return createHash("sha256").update(stableJson(value)).digest("hex").slice(0, 24);
}

function ymd(value: unknown): string | null {
  if (value == null || value === "") return null;
  const text = String(value).trim().slice(0, 10);
  return /^\d{4}-\d{2}-\d{2}$/.test(text) ? text : null;
}

function importIdForOffer(offer: OfferRow): string {
  return String(offer.import_id ?? "legacy-no-import");
}

export function resolveFeedSnapshot(params: {
  surface: SnapshotSurface;
  offers: OfferRow[];
  dataAsOfYmd: string;
  featureFlags?: Record<string, unknown>;
  createdAt?: string;
  explicitMixExplanation?: string | null;
}): TimeSnapshotBoundary {
  const offerIds = params.offers.map((offer) => String(offer.id)).sort((a, b) => a.localeCompare(b, "cs", { numeric: true }));
  const importBatchIds = [...new Set(params.offers.map(importIdForOffer))].sort((a, b) => a.localeCompare(b, "cs"));
  const validFromMax = params.offers
    .map((offer) => ymd(offer.valid_from))
    .filter((value): value is string => value != null)
    .sort((a, b) => b.localeCompare(a, "cs"))[0] ?? params.dataAsOfYmd;
  const validToMin = params.offers
    .map((offer) => ymd(offer.valid_to))
    .filter((value): value is string => value != null)
    .sort((a, b) => a.localeCompare(b, "cs"))[0] ?? null;
  const featureFlags = params.featureFlags ?? {};
  const feedSnapshotId = `feed_${hash({
    contract: TIME_SNAPSHOT_CONTRACT_VERSION,
    importBatchIds,
    offerIds,
    dataAsOfYmd: params.dataAsOfYmd,
    validFromMax,
    validToMin,
    featureFlags,
  })}`;
  const mixedBatch = importBatchIds.length > 1;
  const mixExplanation =
    params.explicitMixExplanation ??
    (mixedBatch ? "Feed intentionally contains active offers from multiple import batches under one resolved snapshot." : null);
  const rankingSnapshotId = `rank_${hash({
    feedSnapshotId,
    offerIds,
    rankingFlags: featureFlags,
  })}`;
  return {
    surface: params.surface,
    snapshotId: `${params.surface}_${hash({ feedSnapshotId, surface: params.surface })}`,
    feedSnapshotId,
    importBatchIds,
    rankingSnapshotId,
    dataAsOfYmd: params.dataAsOfYmd,
    offerIds,
    featureFlags,
    createdAt: params.createdAt ?? new Date().toISOString(),
    mixedBatch,
    mixExplanation,
  };
}

export function bindSurfaceToSnapshot(
  source: TimeSnapshotBoundary,
  surface: SnapshotSurface,
  options: { freshRecompute?: boolean; explanation?: string | null } = {},
): TimeSnapshotBoundary {
  return {
    ...source,
    surface,
    snapshotId: `${surface}_${hash({
      feedSnapshotId: source.feedSnapshotId,
      surface,
      freshRecompute: options.freshRecompute === true,
      explanation: options.explanation ?? null,
    })}`,
    mixExplanation: options.explanation ?? source.mixExplanation,
  };
}

export function checkSnapshotConsistency(
  expected: TimeSnapshotBoundary,
  actual: TimeSnapshotBoundary,
  options: { allowExplicitMix?: boolean; requireRankingMatch?: boolean } = {},
): SnapshotDriftCheck {
  if (options.requireRankingMatch && expected.rankingSnapshotId !== actual.rankingSnapshotId) {
    return {
      ok: false,
      reason: "ranking_render_mismatch",
      details: {
        expectedRankingSnapshotId: expected.rankingSnapshotId,
        actualRankingSnapshotId: actual.rankingSnapshotId,
      },
    };
  }
  if (expected.feedSnapshotId === actual.feedSnapshotId) {
    return { ok: true, reason: "same_snapshot", details: { feedSnapshotId: expected.feedSnapshotId } };
  }
  if (options.allowExplicitMix && actual.mixExplanation) {
    return {
      ok: true,
      reason: "explicit_mix",
      details: {
        expectedFeedSnapshotId: expected.feedSnapshotId,
        actualFeedSnapshotId: actual.feedSnapshotId,
        explanation: actual.mixExplanation,
      },
    };
  }
  return {
    ok: false,
    reason: "snapshot_mismatch",
    details: {
      expectedFeedSnapshotId: expected.feedSnapshotId,
      actualFeedSnapshotId: actual.feedSnapshotId,
      expectedSurface: expected.surface,
      actualSurface: actual.surface,
    },
  };
}

export function checkPaginationSnapshot(
  firstPage: TimeSnapshotBoundary,
  nextPage: TimeSnapshotBoundary,
  firstPageIds: string[],
  nextPageIds: string[],
): SnapshotDriftCheck {
  if (firstPage.feedSnapshotId !== nextPage.feedSnapshotId) {
    return checkSnapshotConsistency(firstPage, nextPage);
  }
  const overlap = firstPageIds.filter((id) => nextPageIds.includes(id));
  if (overlap.length > 0) {
    return {
      ok: false,
      reason: "pagination_drift",
      details: { duplicateOfferIds: overlap },
    };
  }
  return { ok: true, reason: "same_snapshot", details: { feedSnapshotId: firstPage.feedSnapshotId } };
}
