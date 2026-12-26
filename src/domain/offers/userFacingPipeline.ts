import type { OfferRow } from "@/lib/offerDisplay";
import { parseOfferDateYmd } from "@/lib/offerDisplay";
import { getOfferPipelineMode, type OfferPipelineMode } from "./env";
import { filterUserFacingOffers, type OfferBlockReason } from "./guards";
import { dedupeOffers } from "./dedupe";

export type UserFacingMetrics = {
  inputCount: number;
  blockedBeforeDedupe: number;
  blockedByReason: Record<OfferBlockReason, number>;
  duplicateDropped: number;
  outputCount: number;
  pipelineMode: OfferPipelineMode;
  expiredBlocked: number;
};

/**
 * Jediný vstupní bod: filtr platnosti + pipeline + deduplikace.
 */
export function runUserFacingOfferPipeline(
  raw: OfferRow[],
  todayYmd: string,
  pipelineMode: OfferPipelineMode = getOfferPipelineMode(),
  includeFuture = false,
): {
  offers: OfferRow[];
  metrics: UserFacingMetrics;
  /** Datum, od kterého AI / UI logicky „čerpá“ (nejnovější začátek platnosti ve výstupu). */
  dataAsOfYmd: string;
} {
  const inputCount = raw.length;
  const { ok, blocked, byReason } = filterUserFacingOffers(
    raw,
    todayYmd,
    pipelineMode,
    includeFuture,
  );
  const { merged, duplicateDropped } = dedupeOffers(ok, {
    includeNearDuplicateHints: false,
  });

  let dataAsOfYmd = todayYmd;
  let maxFrom = "";
  for (const o of merged) {
    const f = parseOfferDateYmd(o.valid_from);
    if (f && f <= todayYmd && f > maxFrom) maxFrom = f;
  }
  if (maxFrom) dataAsOfYmd = maxFrom;

  const metrics: UserFacingMetrics = {
    inputCount,
    blockedBeforeDedupe: blocked,
    blockedByReason: byReason,
    duplicateDropped,
    outputCount: merged.length,
    pipelineMode,
    expiredBlocked: byReason.expired,
  };

  return { offers: merged, metrics, dataAsOfYmd };
}
