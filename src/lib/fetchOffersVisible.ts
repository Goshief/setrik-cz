import { getSupabaseAdmin } from "./supabaseAdmin";
import { sanitizeOfferSearchInput } from "./offerSearch";
import type { OfferRow } from "./offerDisplay";
import { filterOffersForPublicSearch } from "./offerInternalTestFilter";
import { normalizeDatabaseOfferId } from "./offerId";
import type { SupabaseClient } from "@supabase/supabase-js";

/**
 * Očekávané sloupce view `offers_visible` (dokumentace + kompatibilita).
 * Explicitní projekce pro veřejný feed; nečte auditní a administrační sloupce.
 */
export const OFFERS_VISIBLE_COLUMN_LIST = [
  "id",
  "store_id",
  "extracted_name",
  "normalized_name",
  "product_family_key",
  "comparable_group_key",
  "price_total",
  "price_corrected_total",
  "price_standard",
  "price_after_sale",
  "price_with_loyalty_card",
  "has_loyalty_card_price",
  "price_public_blocked",
  "price_anomaly_flag",
  "price_anomaly_severity",
  "promo_type",
  "brand",
  "brand_type",
  "category",
  "pack_qty",
  "pack_unit",
  "pack_unit_qty",
  "unit_base",
  "unit_base_qty",
  "valid_from",
  "valid_to",
  "is_active_today",
  "is_future",
  "unit_price_value",
  "unit_price_unit",
  "image_url",
  "candidate_image_url",
  "approved_image_key",
  "suggested_image_key",
  "image_key",
  "candidate_image_key",
  "primary_image_asset_id",
  "display_image_source_type",
  "image_admin_approved",
  "image_shadow_disabled",
  "image_shadow_review_status",
  "review_status",
  "review_reason",
  "multipack_count",
  "multipack_item_qty",
  "multipack_total_base_qty",
] as const;

const OFFERS_VISIBLE_SELECT = OFFERS_VISIBLE_COLUMN_LIST.join(",");

function postgrestMessage(error: unknown): string {
  if (error && typeof error === "object" && "message" in error) {
    return String((error as { message: unknown }).message);
  }
  return "";
}

function normalizeOfferRows(rows: unknown[] | null): OfferRow[] {
  return (rows ?? []).map((row) => {
    const record = row as Record<string, unknown>;
    return {
      ...record,
      id: normalizeDatabaseOfferId(record.id),
    } as unknown as OfferRow;
  });
}

type SearchColumnsMode = "extracted" | "extracted_or_normalized";

/** Řazení homepage / CSV — query `?sort=…` */
export type HomeOffersSort =
  | "date_desc"
  | "date_asc"
  | "price_asc"
  | "price_desc"
  | "valid_to_asc"
  | "store_asc";

const DEFAULT_SORT: HomeOffersSort = "date_desc";

export function parseHomeOffersSort(raw: string | undefined): HomeOffersSort {
  if (
    raw === "date_desc" ||
    raw === "date_asc" ||
    raw === "price_asc" ||
    raw === "price_desc" ||
    raw === "valid_to_asc" ||
    raw === "store_asc"
  ) {
    return raw;
  }
  return DEFAULT_SORT;
}

/** Filtr typu značky v `offers_visible.brand_type` — query `?brand_type=` */
export type HomeBrandTypeFilter =
  | ""
  | "private_label"
  | "manufacturer"
  /** Jen řádky bez vyplněného typu (NULL v DB). */
  | "_null";

export function parseHomeBrandTypeFilter(
  raw: string | undefined,
): HomeBrandTypeFilter {
  if (
    raw === "private_label" ||
    raw === "manufacturer" ||
    raw === "_null"
  ) {
    return raw;
  }
  return "";
}

type OrderKey = "valid_from" | "valid_to" | "id" | "price_total" | "store_id";

function buildOffersQuery(
  selectList: string,
  orders: Array<{ column: OrderKey; ascending: boolean }>,
  search?: string,
  storeId?: string,
  category?: string,
  brandType: HomeBrandTypeFilter = "",
  searchColumns: SearchColumnsMode = "extracted_or_normalized",
  rowLimit: number = 200,
  supabase: SupabaseClient = getSupabaseAdmin(),
  signal?: AbortSignal,
  activeOnly = false,
) {
  let query = supabase.from("offers_visible").select(selectList);
  if (signal) {
    query = query.abortSignal(signal);
  }
  for (const o of orders) {
    query = query.order(o.column, { ascending: o.ascending });
  }
  query = query.limit(Math.min(Math.max(1, rowLimit), 5000));

  const q = sanitizeOfferSearchInput(search ?? "");
  if (q) {
    const pattern = `%${q}%`;
    if (searchColumns === "extracted_or_normalized") {
      const quoted = `"${pattern.replace(/"/g, '""')}"`;
      query = query.or(
        `extracted_name.ilike.${quoted},normalized_name.ilike.${quoted}`,
      );
    } else {
      query = query.ilike("extracted_name", pattern);
    }
  }

  if (storeId && storeId !== "") {
    query = query.eq("store_id", storeId);
  }

  if (category && category !== "") {
    query = query.eq("category", category);
  }

  if (brandType === "_null") {
    query = query.is("brand_type", null);
  } else if (brandType === "private_label" || brandType === "manufacturer") {
    query = query.eq("brand_type", brandType);
  }

  if (activeOnly) {
    query = query.eq("is_active_today", true);
  }

  return query;
}

async function fetchOffersRawFallback(
  orders: Array<{ column: OrderKey; ascending: boolean }>,
  search?: string,
  storeId?: string,
  category?: string,
  brandType: HomeBrandTypeFilter = "",
  rowLimit: number = 200,
  supabase: SupabaseClient = getSupabaseAdmin(),
  signal?: AbortSignal,
  activeOnly = false,
): Promise<OfferRow[] | null> {
  // Fallback pro případy, kdy view offers_visible vrací 0 (např. starší/přísnější definice view).
  let query = supabase.from("offers_raw").select("*");
  if (signal) {
    query = query.abortSignal(signal);
  }
  for (const o of orders) {
    query = query.order(o.column, { ascending: o.ascending });
  }
  query = query.limit(Math.min(Math.max(1, rowLimit), 5000));

  const q = sanitizeOfferSearchInput(search ?? "");
  if (q) {
    const pattern = `%${q}%`;
    const quoted = `"${pattern.replace(/"/g, '""')}"`;
    query = query.or(
      `extracted_name.ilike.${quoted},normalized_name.ilike.${quoted}`,
    );
  }
  if (storeId && storeId !== "") query = query.eq("store_id", storeId);
  if (category && category !== "") query = query.eq("category", category);
  if (brandType === "_null") query = query.is("brand_type", null);
  if (brandType === "private_label" || brandType === "manufacturer") {
    query = query.eq("brand_type", brandType);
  }
  if (activeOnly) query = query.eq("is_active_today", true);

  console.info("[setrik-products] query start source=offers_raw_fallback");
  const { data, error } = await query;
  if (error) return null;
  const rows = normalizeOfferRows(data);
  const first = rows[0];
  const publicRows = filterOffersForPublicSearch(rows as unknown as Record<string, unknown>[]) as OfferRow[];
  console.info(`[setrik-products] rows_loaded=${publicRows.length} source=offers_raw_fallback`);
  console.info(
    `[setrik-products] first_row_keys=${first ? Object.keys(first).join(",") : ""}`,
  );
  return publicRows;
}

function orderChainsForSort(sort: HomeOffersSort): Array<Array<{ column: OrderKey; ascending: boolean }>> {
  const dateAsc = sort === "date_asc";
  const priceAsc = sort === "price_asc";

  if (sort === "valid_to_asc") {
    return [
      [
        { column: "valid_to", ascending: true },
        { column: "id", ascending: false },
      ],
      [
        { column: "valid_from", ascending: false },
        { column: "id", ascending: false },
      ],
      [{ column: "id", ascending: false }],
    ];
  }

  if (sort === "store_asc") {
    return [
      [
        { column: "store_id", ascending: true },
        { column: "id", ascending: false },
      ],
      [{ column: "id", ascending: false }],
    ];
  }

  if (sort === "price_asc" || sort === "price_desc") {
    return [
      [
        { column: "price_total", ascending: priceAsc },
        { column: "id", ascending: priceAsc },
      ],
      [
        { column: "valid_from", ascending: false },
        { column: "id", ascending: false },
      ],
      [{ column: "id", ascending: false }],
    ];
  }

  return [
    [
      { column: "valid_from", ascending: dateAsc },
      { column: "id", ascending: dateAsc },
    ],
    [{ column: "id", ascending: dateAsc }],
  ];
}

/**
 * Načte nabídky z `offers_visible` (stejná logika jako homepage).
 * @param sort — `date_desc` | `date_asc` | `price_asc` | `price_desc` (URL `?sort=`).
 * @param brandType — `private_label` | `manufacturer` | `_null` | `` (URL `?brand_type=`).
 * @param rowLimit — max. řádků z PostgREST (default 200; větší limit pro nákupní seznam / úplnější feed).
 */
export async function fetchOffersForHome(
  search?: string,
  storeId?: string,
  category?: string,
  sort: HomeOffersSort = DEFAULT_SORT,
  brandType: HomeBrandTypeFilter = "",
  rowLimit: number = 200,
  supabase: SupabaseClient = getSupabaseAdmin(),
  signal?: AbortSignal,
  activeOnly = false,
): Promise<OfferRow[]> {
  const orderChains = orderChainsForSort(sort);
  const hasSearch = Boolean(sanitizeOfferSearchInput(search ?? ""));
  const searchModes: SearchColumnsMode[] = hasSearch
    ? ["extracted_or_normalized", "extracted"]
    : ["extracted"];

  for (let c = 0; c < orderChains.length; c++) {
    const orders = orderChains[c]!;

    for (let j = 0; j < searchModes.length; j++) {
      const searchColumns = searchModes[j]!;
      console.info("[setrik-products] query start source=offers_visible");
      const { data, error } = await buildOffersQuery(
        OFFERS_VISIBLE_SELECT,
        orders,
        search,
        storeId,
        category,
        brandType,
        searchColumns,
        rowLimit,
        supabase,
        signal,
        activeOnly,
      );
      if (signal?.aborted) {
        throw new DOMException("offers query aborted", "AbortError");
      }

      if (!error) {
        const rows = normalizeOfferRows(data);
        const first = rows[0];
        console.info(`[setrik-products] rows_loaded=${rows.length} source=offers_visible`);
        console.info(
          `[setrik-products] first_row_keys=${first ? Object.keys(first).join(",") : ""}`,
        );
        if (rows.length === 0) {
          const fallback = await fetchOffersRawFallback(
            orders,
            search,
            storeId,
            category,
            brandType,
            rowLimit,
            supabase,
            signal,
            activeOnly,
          );
          if (fallback && fallback.length > 0) {
            return fallback;
          }
        }
        if (
          (sort === "price_asc" || sort === "price_desc") &&
          c > 0
        ) {
          console.warn(
            "[fetchOffersForHome] offers_visible: řazení podle ceny nedostupné – použito řazení podle data / id.",
          );
        }
        const publicMerged = filterOffersForPublicSearch(
          rows as unknown as Record<string, unknown>[],
        ) as OfferRow[];
        return publicMerged;
      }

      let lastError: typeof error = error;
      let msg = postgrestMessage(error);

      const noBrandTypeColumn =
        brandType !== "" &&
        msg.includes("brand_type") &&
        (msg.includes("does not exist") ||
          msg.includes("42703") ||
          msg.includes("schema cache"));
      if (noBrandTypeColumn) {
        console.warn(
          "[fetchOffersForHome] offers_visible: sloupec brand_type ve view chybí nebo nelze filtrovat – načítám bez filtru typu značky.",
        );
        const retry = await buildOffersQuery(
          OFFERS_VISIBLE_SELECT,
          orders,
          search,
          storeId,
          category,
          "",
          searchColumns,
          rowLimit,
          supabase,
          signal,
          activeOnly,
        );
        if (signal?.aborted) {
          throw new DOMException("offers query aborted", "AbortError");
        }
        if (!retry.error) {
          const retryRows = normalizeOfferRows(retry.data);
          const publicMerged = filterOffersForPublicSearch(
            retryRows as unknown as Record<string, unknown>[],
          ) as OfferRow[];
          return publicMerged;
        }
        lastError = retry.error;
        msg = postgrestMessage(retry.error);
      }

      if (
        hasSearch &&
        searchColumns === "extracted_or_normalized" &&
        j === 0 &&
        msg.includes("normalized_name")
      ) {
        console.warn(
          "[fetchOffersForHome] offers_visible: normalized_name ve view chybí – hledám jen v extracted_name.",
        );
        continue;
      }

      const noValidFrom =
        orders.some((o) => o.column === "valid_from") &&
        msg.includes("valid_from") &&
        (msg.includes("does not exist") ||
          msg.includes("42703") ||
          msg.includes("schema cache"));
      if (noValidFrom) {
        console.warn(
          "[fetchOffersForHome] offers_visible: valid_from v řazení chybí – zkouším další strategii.",
        );
        break;
      }

      const noPrice =
        (sort === "price_asc" || sort === "price_desc") &&
        orders.some((o) => o.column === "price_total") &&
        msg.includes("price_total") &&
        (msg.includes("does not exist") ||
          msg.includes("42703") ||
          msg.includes("schema cache"));
      if (noPrice) {
        console.warn(
          "[fetchOffersForHome] offers_visible: price_total v řazení chybí – zkouším fallback.",
        );
        break;
      }

      const noValidTo =
        orders.some((o) => o.column === "valid_to") &&
        msg.includes("valid_to") &&
        (msg.includes("does not exist") ||
          msg.includes("42703") ||
          msg.includes("schema cache"));
      if (noValidTo) {
        console.warn(
          "[fetchOffersForHome] offers_visible: valid_to v řazení chybí – zkouším další strategii.",
        );
        break;
      }

      const noStoreId =
        orders.some((o) => o.column === "store_id") &&
        msg.includes("store_id") &&
        (msg.includes("does not exist") ||
          msg.includes("42703") ||
          msg.includes("schema cache"));
      if (noStoreId) {
        console.warn(
          "[fetchOffersForHome] offers_visible: store_id v řazení chybí – zkouším další strategii.",
        );
        break;
      }

      throw lastError;
    }
  }

  throw new Error("fetchOffersForHome: nepodařilo se načíst nabídky.");
}

/** Administrační varianta nad cílovým query builderem s vyšším limitem. */
export async function fetchAllOffersForHome(
  search?: string,
  storeId?: string,
  category?: string,
  sort: HomeOffersSort = DEFAULT_SORT,
  brandType: HomeBrandTypeFilter = "",
  _options: Record<string, unknown> = {},
): Promise<OfferRow[]> {
  const requestedLimit = Number(_options.rowLimit);
  const rowLimit = Number.isFinite(requestedLimit)
    ? Math.min(Math.max(1, Math.trunc(requestedLimit)), 5000)
    : 5000;
  const activeOnly = _options.activeOnly === true;

  return fetchOffersForHome(
    search,
    storeId,
    category,
    sort,
    brandType,
    rowLimit,
    getSupabaseAdmin(),
    undefined,
    activeOnly,
  );
}
