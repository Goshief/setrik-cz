import type { OfferRow } from "@/lib/offerDisplay";

export const RANKING_CONTRACT_VERSION = "bod75-deterministic-ranking-v1";

export const RANKING_SURFACE_RELATIONSHIP = {
  homepage:
    "blended organic relevance, personalization deltas, CTR self-ranking and explicit sponsored slot layer",
  prehled:
    "pure sortable/public list using the same organic quality score with prehled-scoped boosts",
  aiHomepage:
    "top homepage subset with stricter confidence and explanation guardrails",
  planner:
    "cheapest/best-unit recommendation after exactness tiering; sponsored metadata is ignored",
} as const;

export const ORGANIC_RANKING_FORBIDDEN_INPUTS = [
  "implicit database order",
  "sponsored paid priority as organic relevance",
  "cache insertion order",
  "component-local resorting",
  "unreviewed rejected inference winners",
] as const;

export function stableOfferId(value: unknown): string {
  return String(value ?? "").trim();
}

export function compareStableOfferIdentity(
  a: Pick<OfferRow, "id"> | { id: unknown },
  b: Pick<OfferRow, "id"> | { id: unknown },
): number {
  return stableOfferId(a.id).localeCompare(stableOfferId(b.id), "cs", {
    numeric: true,
  });
}

export function compareStableOfferIdentityDesc(
  a: Pick<OfferRow, "id"> | { id: unknown },
  b: Pick<OfferRow, "id"> | { id: unknown },
): number {
  return compareStableOfferIdentity(b, a);
}

export function compareNullableNumberAsc(a: number | null, b: number | null): number {
  if (a === null && b === null) return 0;
  if (a === null) return 1;
  if (b === null) return -1;
  return a - b;
}

export function compareNullableNumberDesc(a: number | null, b: number | null): number {
  if (a === null && b === null) return 0;
  if (a === null) return 1;
  if (b === null) return -1;
  return b - a;
}

export function parseRankingDateYmd(value: unknown, fallback: string): string {
  if (value == null || value === "") return fallback;
  const ymd = String(value).trim().slice(0, 10);
  return /^\d{4}-\d{2}-\d{2}$/.test(ymd) ? ymd : fallback;
}

export function sourceConfidencePenalty(metadata: OfferRow["editorial_source_metadata"] | null | undefined): number {
  const price = metadata?.price_total;
  if (price?.source !== "inferred") return 0;
  const confidence = Number(price.confidence ?? 0.55);
  const bounded = Number.isFinite(confidence) ? Math.min(1, Math.max(0, confidence)) : 0.55;
  return Math.round((1 - bounded) * 30);
}
