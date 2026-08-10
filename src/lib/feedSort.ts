import type { HomeOffersSort } from "@/lib/fetchOffersVisible";

/** Řazení feedu — URL `?sort=` na `/hledani`; výchozí při hledání = největší rozdíl. */
export const FEED_SORT_MODES = [
  "savings_desc",
  "valid_to_asc",
  "date_desc",
  "store_asc",
] as const;

export type FeedSortMode = (typeof FEED_SORT_MODES)[number];

export function parseFeedSort(
  raw: string | undefined,
  opts: { page: "home" | "hledani"; hasSearchQuery: boolean },
): FeedSortMode {
  const v = (raw ?? "").trim();
  if (
    v === "savings_desc" ||
    v === "valid_to_asc" ||
    v === "date_desc" ||
    v === "store_asc"
  ) {
    return v;
  }
  if (opts.page === "hledani" && opts.hasSearchQuery) return "savings_desc";
  return "date_desc";
}

/** Mapování na SQL řazení (savings = větší vzorek z DB, finální pořadí v paměti). */
export function mapFeedSortToHomeOffersSort(feed: FeedSortMode): HomeOffersSort {
  if (feed === "savings_desc") return "date_desc";
  if (feed === "valid_to_asc") return "valid_to_asc";
  if (feed === "store_asc") return "store_asc";
  return "date_desc";
}

export function rowLimitForFeedSort(feed: FeedSortMode): number {
  return feed === "savings_desc" ? 500 : 200;
}
