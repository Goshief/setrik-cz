import { firstQueryValue } from "@/lib/firstQueryValue";

export const HOMEPAGE_SORT_MODES = [
  "relevance_desc",
  "savings_desc",
  "name_asc",
  "price_after_asc",
  "price_after_desc",
  "valid_to_asc",
  "store_asc",
  "newest",
] as const;

export const HOMEPAGE_DEFAULT_PAGE_SIZE = 100;
export const HOMEPAGE_MAX_PAGE_SIZE = 100;

export type HomepageSortMode = (typeof HOMEPAGE_SORT_MODES)[number];

export type HomepageOffersQuery = {
  q: string;
  store: string;
  sort: HomepageSortMode;
  cardOnly: boolean;
  photoOnly: boolean;
  withOriginalOnly: boolean;
  testMode: boolean;
  testRunId: string;
  page: number;
  limit: number;
};

type QueryRecord = Record<string, string | string[] | undefined>;
type QueryGetter = { get: (name: string) => string | null };
type QueryInput = QueryRecord | URLSearchParams | QueryGetter;

function readValue(input: QueryInput, key: string): string {
  if (typeof URLSearchParams !== "undefined" && input instanceof URLSearchParams) {
    return input.get(key) ?? "";
  }

  const maybeGetter = input as Partial<QueryGetter>;
  if (typeof maybeGetter.get === "function") {
    return maybeGetter.get(key) ?? "";
  }

  return firstQueryValue((input as QueryRecord)[key]);
}

function isHomepageSortMode(value: string): value is HomepageSortMode {
  return HOMEPAGE_SORT_MODES.includes(value as HomepageSortMode);
}

export function parseHomepageOffersQuery(
  input: QueryInput,
): HomepageOffersQuery {
  const rawSort = readValue(input, "sort").trim();
  const rawPage = Number(readValue(input, "page").trim() || "1");
  const rawLimit = Number(
    readValue(input, "limit").trim() || String(HOMEPAGE_DEFAULT_PAGE_SIZE),
  );

  return {
    q: readValue(input, "q").trim(),
    store: readValue(input, "store").trim(),
    sort: isHomepageSortMode(rawSort) ? rawSort : "relevance_desc",
    cardOnly: readValue(input, "card") === "1",
    photoOnly: readValue(input, "photo") === "1",
    withOriginalOnly: readValue(input, "original") === "1",
    testMode: readValue(input, "test_mode") === "1",
    testRunId: readValue(input, "test_run_id").trim(),
    page: Number.isFinite(rawPage) && rawPage > 0 ? Math.floor(rawPage) : 1,
    limit:
      Number.isFinite(rawLimit) && rawLimit > 0
        ? Math.min(HOMEPAGE_MAX_PAGE_SIZE, Math.floor(rawLimit))
        : HOMEPAGE_DEFAULT_PAGE_SIZE,
  };
}
