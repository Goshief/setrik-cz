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
      .select("*")
      .eq("comparable_group_key", group)
      .neq("id", reference.id)
      .order("valid_from", { ascending: false });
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
