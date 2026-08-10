import type { OfferRow } from "@/lib/offerDisplay";
import { getSupabaseUrlFromEnv } from "@/lib/supabaseEnv";

export type HomeFeedDropReason =
  | "malformed_row"
  | "missing_href"
  | "inactive_today"
  | "pipeline_guard"
  | "missing_display_price"
  | "query_filter"
  | "dedupe_identity"
  | "user_query_filter";

export type HomeFeedCounts = {
  /** Rows returned from PostgREST before active-only + pipeline (paginated fetch). */
  rowsRawFromSupabase: number;
  rawVisibleRowsFromSupabase: number;
  rowsAfterValidation: number;
  rowsDroppedByValidation: number;
  rowsAfterDateFilter: number;
  rowsAfterReviewFilter: number;
  rowsAfterImageFilter: number;
  rowsAfterPriceFilter: number;
  rowsAfterSearch: number;
  rowsAfterDedupe: number;
  rowsAfterRanking: number;
  totalActiveCount: number;
  filteredCount: number;
  page: number;
  limit: number;
  offset: number;
  itemsOnPage: number;
  totalFiltered: number;
  totalPages: number;
  totalActive: number;
  pipelineMode: string;
  supabaseUrlHost: string | null;
  loadError: string | null;
  fallbackReason: string | null;
};

const MAX_ROW_DROP_LOGS = 10;
let rowDropLogCount = 0;

export function resetHomeFeedRowDropLogs(): void {
  rowDropLogCount = 0;
}

export function logHomeFeedRowDropped(params: {
  id: string | number | null | undefined;
  reason: HomeFeedDropReason;
  missingFields?: string[];
  invalidFields?: string[];
}): void {
  if (rowDropLogCount >= MAX_ROW_DROP_LOGS) return;
  rowDropLogCount += 1;
  console.info("[HOME_FEED_ROW_DROPPED]", {
    id: params.id ?? null,
    reason: params.reason,
    missingFields: params.missingFields ?? [],
    invalidFields: params.invalidFields ?? [],
  });
}

export function supabaseUrlHostSafe(): string | null {
  const url = getSupabaseUrlFromEnv();
  if (!url) return null;
  try {
    return new URL(url).hostname;
  } catch {
    return null;
  }
}

export function logHomeFeedCounts(counts: HomeFeedCounts): void {
  console.info("[HOME_FEED_COUNTS]", counts);
}

export function logHomeFeedLoadError(error: unknown, context: Record<string, unknown> = {}): void {
  const message = error instanceof Error ? error.message : String(error ?? "unknown_error");
  console.error("[HOME_FEED_LOAD_ERROR]", {
    message,
    supabaseUrlHost: supabaseUrlHostSafe(),
    ...context,
  });
}

export function describeOfferRowGaps(row: OfferRow): {
  missingFields: string[];
  invalidFields: string[];
} {
  const missingFields: string[] = [];
  const invalidFields: string[] = [];

  if (row.id == null || String(row.id).trim() === "") {
    missingFields.push("id");
  }
  if (!String(row.extracted_name ?? row.normalized_name ?? "").trim()) {
    missingFields.push("extracted_name|normalized_name");
  }
  if (row.store_id == null || String(row.store_id).trim() === "") {
    missingFields.push("store_id");
  }
  if (row.price_total == null || String(row.price_total).trim() === "") {
    missingFields.push("price_total");
  }

  return { missingFields, invalidFields };
}
