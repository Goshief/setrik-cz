import { getOfferPipelineMode } from "@/domain/offers/env";
import { guardUserFacingOffer } from "@/domain/offers/guards";
import { resolveOfferPrice } from "@/domain/offers/priceModel";
import { createPublicSupabaseClient } from "@/lib/supabase/public";
import { isSupabaseEnvComplete } from "@/lib/supabaseEnv";
import type { OfferRow } from "@/lib/offerDisplay";
import { enrichOffersWithCardImageUrls } from "@/lib/mapOfferToProductCard";
import { isOfferHiddenFromPublicSearch } from "@/lib/offerInternalTestFilter";
import { normalizeDatabaseOfferId, parseOfferId } from "@/lib/offerId";
import {
  buildOfferDetailViewModel,
  type OfferDetailViewModel,
} from "@/lib/offerDetailViewModel";
import { todayYmdInPrague } from "@/lib/pragueDate";
import { findRecoveryOfferRowById } from "@/lib/recoveryCatalogRuntime";

export const OFFER_DETAIL_SELECT = [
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
  "multipack_count",
  "multipack_item_qty",
  "multipack_total_base_qty",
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
  "source_type",
  "review_status",
  "review_reason",
].join(",");

export type OfferDetailUnavailableReason =
  | "internal"
  | "future"
  | "pipeline_not_published"
  | "invalid_dates"
  | "invalid_price"
  | "invalid_identity"
  | "unsafe_price";

export type OfferDetailLoadError = {
  code: string;
  message: string;
  details: string | null;
  hint: string | null;
};

export type OfferDetailLoadResult =
  | { kind: "found"; viewModel: OfferDetailViewModel }
  | { kind: "expired"; viewModel: OfferDetailViewModel }
  | {
      kind: "unavailable";
      offerId: string;
      reason: OfferDetailUnavailableReason;
    }
  | { kind: "not_found"; offerId: string }
  | { kind: "error"; offerId: string; error: OfferDetailLoadError };

function errorFields(error: unknown, fallbackCode: string): OfferDetailLoadError {
  const record =
    error && typeof error === "object"
      ? (error as Record<string, unknown>)
      : {};
  return {
    code: String(record.code ?? fallbackCode),
    message: String(
      record.message ??
        (error instanceof Error ? error.message : "Unknown database error"),
    ),
    details: record.details == null ? null : String(record.details),
    hint: record.hint == null ? null : String(record.hint),
  };
}

function unsafeResolvedPrice(offer: OfferRow, todayYmd: string): boolean {
  return resolveOfferPrice(offer, "shopping", todayYmd).blockedReasons.some(
    (reason) =>
      reason === "price_public_blocked" ||
      reason === "critical_price_anomaly" ||
      reason === "no_valid_price",
  );
}

function viewModelFromOfferRow(
  normalized: OfferRow,
  offerId: string,
  todayYmd: string,
): OfferDetailLoadResult {
  if (
    isOfferHiddenFromPublicSearch(
      normalized as unknown as Record<string, unknown>,
    )
  ) {
    return { kind: "unavailable", offerId, reason: "internal" };
  }

  const guard = guardUserFacingOffer(
    normalized,
    todayYmd,
    getOfferPipelineMode(),
  );
  const [offer] = enrichOffersWithCardImageUrls([normalized]);
  if (!offer) {
    return {
      kind: "error",
      offerId,
      error: {
        code: "OFFER_DETAIL_NORMALIZATION_FAILED",
        message: "Offer image normalization returned no row",
        details: null,
        hint: null,
      },
    };
  }

  if (!guard.ok) {
    if (guard.reason === "expired") {
      return {
        kind: "expired",
        viewModel: buildOfferDetailViewModel(
          offer,
          "expired",
          todayYmd,
        ),
      };
    }
    return {
      kind: "unavailable",
      offerId,
      reason: guard.reason,
    };
  }

  if (unsafeResolvedPrice(offer, todayYmd)) {
    return { kind: "unavailable", offerId, reason: "unsafe_price" };
  }

  return {
    kind: "found",
    viewModel: buildOfferDetailViewModel(offer, "active", todayYmd),
  };
}

function loadBundledRecoveryDetail(
  offerId: string,
  todayYmd: string,
): OfferDetailLoadResult | null {
  const bundled = findRecoveryOfferRowById(offerId);
  if (!bundled) return null;
  return viewModelFromOfferRow(bundled, offerId, todayYmd);
}

/**
 * Samostatný read konkrétní veřejné nabídky. `offers_raw` se záměrně nepoužívá:
 * runtime schéma negarantuje, že raw řádek prošel stejnými public/lifecycle
 * pravidly jako `offers_visible`.
 */
export async function loadOfferDetailById(
  id: string,
  todayYmd = todayYmdInPrague(),
): Promise<OfferDetailLoadResult> {
  let offerId: string;
  try {
    offerId = parseOfferId(id);
  } catch {
    return { kind: "not_found", offerId: id };
  }

  const bundled = loadBundledRecoveryDetail(offerId, todayYmd);

  if (!isSupabaseEnvComplete()) {
    return (
      bundled ?? {
        kind: "error",
        offerId,
        error: {
          code: "OFFER_DETAIL_CONFIG_MISSING",
          message: "Supabase configuration is incomplete",
          details: null,
          hint: null,
        },
      }
    );
  }

  try {
    const supabase = createPublicSupabaseClient();
    const { data, error } = await supabase
      .from("offers_visible")
      .select(OFFER_DETAIL_SELECT)
      .eq("id", offerId)
      .maybeSingle();

    if (error) {
      if (bundled) return bundled;
      return {
        kind: "error",
        offerId,
        error: errorFields(error, "OFFER_DETAIL_QUERY_FAILED"),
      };
    }
    if (!data) {
      return bundled ?? { kind: "not_found", offerId };
    }

    const databaseRow = data as unknown as Record<string, unknown>;
    const normalized = {
      ...databaseRow,
      id: normalizeDatabaseOfferId(databaseRow.id),
    } as unknown as OfferRow;

    return viewModelFromOfferRow(normalized, offerId, todayYmd);
  } catch (error) {
    if (bundled) return bundled;
    return {
      kind: "error",
      offerId,
      error: errorFields(error, "OFFER_DETAIL_LOAD_FAILED"),
    };
  }
}
