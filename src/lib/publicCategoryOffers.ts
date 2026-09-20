import type { SupabaseClient } from "@supabase/supabase-js";
import { getOfferPipelineMode } from "@/domain/offers/env";
import { runUserFacingOfferPipeline } from "@/domain/offers/userFacingPipeline";
import {
  offerMatchesPublicRetailCategory,
  offerMatchesPublicRetailSubcategory,
} from "@/domain/offers/publicRetailTaxonomy";
import type { OfferRow } from "@/lib/offerDisplay";
import { OFFERS_VISIBLE_COLUMN_LIST } from "@/lib/fetchOffersVisible";
import { normalizeDatabaseOfferId } from "@/lib/offerId";
import { filterOffersForPublicSearch } from "@/lib/offerInternalTestFilter";
import { enrichOffersWithCardImageUrls } from "@/lib/mapOfferToProductCard";
import { preferLoyaltyRowWhenFlyerPairExists } from "@/lib/mergeFlyerLoyaltyOffers";
import { createPublicSupabaseClient } from "@/lib/supabase/public";

const CATEGORY_OFFER_SELECT = [...OFFERS_VISIBLE_COLUMN_LIST, "subcategory"].join(",");
export const PUBLIC_CATEGORY_OFFER_LIMIT = 400;

function normalizeRows(data: unknown[] | null): OfferRow[] {
  return (data ?? []).map((row) => {
    const record = row as Record<string, unknown>;
    return {
      ...record,
      id: normalizeDatabaseOfferId(record.id),
    } as unknown as OfferRow;
  });
}

async function readVisibleOffers(client: SupabaseClient): Promise<OfferRow[]> {
  const { data, error } = await client
    .from("offers_visible")
    .select(CATEGORY_OFFER_SELECT)
    .eq("is_active_today", true)
    .order("valid_from", { ascending: false })
    .limit(PUBLIC_CATEGORY_OFFER_LIMIT);
  if (error) throw error;
  return normalizeRows(data);
}

export async function loadPublicCategoryOffers(
  categoryId: string,
  todayYmd: string,
  subcategoryId?: string,
  client?: SupabaseClient,
) {
  let supabase: SupabaseClient;
  try {
    supabase = client ?? createPublicSupabaseClient();
  } catch {
    return { offers: [] as OfferRow[], dataAsOfYmd: todayYmd };
  }

  const raw = await readVisibleOffers(supabase);
  const publicRows = filterOffersForPublicSearch(
    raw as unknown as Record<string, unknown>[],
  ) as OfferRow[];
  const pipeline = runUserFacingOfferPipeline(publicRows, todayYmd, getOfferPipelineMode());
  const categoryOffers = preferLoyaltyRowWhenFlyerPairExists(pipeline.offers).filter((offer) =>
    offerMatchesPublicRetailCategory(offer, categoryId),
  );
  const active = subcategoryId
    ? categoryOffers.filter((offer) =>
        offerMatchesPublicRetailSubcategory(offer, categoryId, subcategoryId),
      )
    : categoryOffers;
  return {
    offers: enrichOffersWithCardImageUrls(active),
    dataAsOfYmd: pipeline.dataAsOfYmd,
  };
}
