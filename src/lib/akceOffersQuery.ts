import { firstQueryValue } from "@/lib/firstQueryValue";

export const AKCE_SORTS = [
  "recommended",
  "savings_desc",
  "price_asc",
  "unit_price_asc",
  "valid_to_asc",
  "store_asc",
] as const;

export type AkceSort = (typeof AKCE_SORTS)[number];
export type AkceValidity = "" | "active" | "future" | "ends_today" | "ends_soon";

export type AkceFilters = {
  q: string;
  store: string;
  category: string;
  validity: AkceValidity;
  promo: string;
  loyaltyOnly: boolean;
  minPrice: number | null;
  maxPrice: number | null;
  sort: AkceSort;
  page: number;
};

export const DEFAULT_AKCE_FILTERS: AkceFilters = {
  q: "",
  store: "",
  category: "",
  validity: "",
  promo: "",
  loyaltyOnly: false,
  minPrice: null,
  maxPrice: null,
  sort: "recommended",
  page: 1,
};

export function parseAkceSort(raw: string): AkceSort {
  return (AKCE_SORTS as readonly string[]).includes(raw)
    ? (raw as AkceSort)
    : "recommended";
}

function parseNonNegativePrice(value: string): number | null {
  if (!value.trim()) return null;
  const parsed = Number(value.trim().replace(",", "."));
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : null;
}

function parsePositivePage(value: string): number {
  const parsed = Number(value);
  return Number.isSafeInteger(parsed) && parsed > 0 ? parsed : 1;
}

function parseValidity(value: string): AkceValidity {
  return value === "active" || value === "future" || value === "ends_today" || value === "ends_soon" ? value : "";
}

export function parseAkceFilters(
  params: Record<string, string | string[] | undefined>,
): AkceFilters {
  const legacySort = firstQueryValue(params.sort);
  return {
    q: firstQueryValue(params.q).trim(),
    store: firstQueryValue(params.store).trim(),
    category: firstQueryValue(params.category).trim(),
    validity: parseValidity(firstQueryValue(params.validity)),
    promo: firstQueryValue(params.promo).trim(),
    loyaltyOnly: firstQueryValue(params.loyalty) === "1",
    minPrice: parseNonNegativePrice(firstQueryValue(params.min)),
    maxPrice: parseNonNegativePrice(firstQueryValue(params.max)),
    sort: parseAkceSort(legacySort === "date_desc" ? "" : legacySort),
    page: parsePositivePage(firstQueryValue(params.page)),
  };
}

export function buildAkceHref(
  filters: AkceFilters,
  page = filters.page,
): string {
  const params = new URLSearchParams();
  if (filters.q.trim()) params.set("q", filters.q.trim());
  if (filters.store) params.set("store", filters.store);
  if (filters.category) params.set("category", filters.category);
  if (filters.validity) params.set("validity", filters.validity);
  if (filters.promo) params.set("promo", filters.promo);
  if (filters.loyaltyOnly) params.set("loyalty", "1");
  if (filters.minPrice != null) params.set("min", String(filters.minPrice));
  if (filters.maxPrice != null) params.set("max", String(filters.maxPrice));
  if (filters.sort !== "recommended") params.set("sort", filters.sort);
  if (page > 1) params.set("page", String(page));
  const query = params.toString();
  return query ? `/akce?${query}` : "/akce";
}

export function buildAkceAliasTarget(
  params: Record<string, string | string[] | undefined>,
): string {
  const first = (value: string | string[] | undefined) =>
    Array.isArray(value) ? (value[0] ?? "") : (value ?? "");
  const detail = first(params.nabidka).trim();
  if (detail) return `/nabidky/${encodeURIComponent(detail)}`;

  const output = new URLSearchParams();
  const q = first(params.q).trim();
  if (q) output.set("q", q);
  const sort = first(params.sort);
  if (sort === "savings_desc" || sort === "valid_to_asc" || sort === "store_asc") {
    output.set("sort", sort);
  }
  if (first(params.card) === "loyalty") output.set("loyalty", "1");
  if (first(params.timing) === "soon") output.set("validity", "ends_soon");
  const query = output.toString();
  return query ? `/akce?${query}` : "/akce";
}
