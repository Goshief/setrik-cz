import { getOfferPipelineMode } from "@/domain/offers/env";
import { guardUserFacingOffer } from "@/domain/offers/guards";
import {
  canUseComparisonGroupForSubstitution,
  fetchComparisonGroupPolicy,
} from "@/lib/comparisonGroups";
import { classifyOfferMatch } from "@/lib/offerMatchPolicy";
import {
  mapOfferToDetailContextCard,
  type OfferDetailContextCard,
} from "@/lib/offerDetailContext";
import type { OfferRow } from "@/lib/offerDisplay";
import { filterOffersForPublicSearch } from "@/lib/offerInternalTestFilter";
import { normalizeDatabaseOfferId } from "@/lib/offerId";
import { enrichOffersWithCardImageUrls } from "@/lib/mapOfferToProductCard";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { isSupabaseEnvComplete } from "@/lib/supabaseEnv";
import { todayYmdInPrague } from "@/lib/pragueDate";

const ALTERNATIVE_POLICY = {
  mode: "substitute" as const,
  allowDifferentBrand: true,
  allowDifferentPackage: true,
};

const ALTERNATIVE_SELECT = [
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
  "approved_image_key",
  "suggested_image_key",
  "image_key",
  "candidate_image_key",
  "primary_image_asset_id",
  "display_image_source_type",
  "image_admin_approved",
  "image_shadow_disabled",
  "image_shadow_review_status",
  "source_table",
  "source_type",
  "review_status",
  "review_reason",
].join(",");

function asRows(data: unknown): OfferRow[] {
  if (!Array.isArray(data)) return [];
  return data.map((row) => {
    const record = row as Record<string, unknown>;
    return {
      ...record,
      id: normalizeDatabaseOfferId(record.id),
    } as unknown as OfferRow;
  });
}

export function selectSafeProductAlternatives(
  reference: OfferRow,
  candidates: OfferRow[],
  todayYmd: string,
): OfferDetailContextCard[] {
  const publicRows = filterOffersForPublicSearch(
    candidates as unknown as Record<string, unknown>[],
  ) as OfferRow[];
  const seen = new Set<string>();

  return publicRows
    .filter((candidate) => {
      const id = String(candidate.id);
      if (id === String(reference.id) || seen.has(id)) return false;
      if (
        classifyOfferMatch(reference, candidate, ALTERNATIVE_POLICY) !==
        "substitute"
      ) {
        return false;
      }
      const guard = guardUserFacingOffer(
        candidate,
        todayYmd,
        getOfferPipelineMode(),
      );
      if (!guard.ok) return false;
      seen.add(id);
      return true;
    })
    .map((offer) => mapOfferToDetailContextCard(offer, todayYmd))
    .filter((card): card is OfferDetailContextCard => card != null)
    .sort(
      (a, b) =>
        (a.unitPriceKc ?? Number.POSITIVE_INFINITY) -
          (b.unitPriceKc ?? Number.POSITIVE_INFINITY) ||
        a.mainPriceKc - b.mainPriceKc ||
        a.storeName.localeCompare(b.storeName, "cs"),
    )
    .slice(0, 6);
}

export async function fetchProductAlternatives(
  reference: OfferRow,
  todayYmd = todayYmdInPrague(),
): Promise<OfferDetailContextCard[]> {
  if (!isSupabaseEnvComplete()) return [];
  const group = String(reference.comparable_group_key ?? "").trim();
  if (!group) return [];

  const groupPolicy = await fetchComparisonGroupPolicy(group);
  if (!canUseComparisonGroupForSubstitution(groupPolicy)) return [];

  try {
    const supabase = await createServerSupabaseClient();
    const { data, error } = await supabase
      .from("offers_visible")
      .select(ALTERNATIVE_SELECT)
      .eq("comparable_group_key", group)
      .neq("id", reference.id)
      .order("valid_from", { ascending: false })
      .limit(60);
    if (error) return [];
    return selectSafeProductAlternatives(
      reference,
      enrichOffersWithCardImageUrls(asRows(data)),
      todayYmd,
    );
  } catch {
    return [];
  }
}
