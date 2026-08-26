import { getOfferPipelineMode } from "@/domain/offers/env";
import { runUserFacingOfferPipeline } from "@/domain/offers/userFacingPipeline";
import {
  offerMatchesPublicRetailCategory,
  offerMatchesPublicRetailSubcategory,
} from "@/domain/offers/publicRetailTaxonomy";
import type { OfferRow } from "@/lib/offerDisplay";
import { normalizeDatabaseOfferId } from "@/lib/offerId";
import { filterOffersForPublicSearch } from "@/lib/offerInternalTestFilter";
import { enrichOffersWithCardImageUrls } from "@/lib/mapOfferToProductCard";
import { preferLoyaltyRowWhenFlyerPairExists } from "@/lib/mergeFlyerLoyaltyOffers";
import { createServerSupabaseClient } from "@/lib/supabase/server";

const CHUNK_SIZE = 500;

async function readVisibleOffers(): Promise<OfferRow[]> {
  const supabase = await createServerSupabaseClient();
  const rows: OfferRow[] = [];
  let offset = 0;
  while (true) {
    const { data, error } = await supabase
      .from("offers_visible")
      .select("*")
      .order("id", { ascending: true })
      .range(offset, offset + CHUNK_SIZE - 1);
    if (error) throw error;
    const chunk = (data ?? []).map((row) => {
      const record = row as Record<string, unknown>;
      return { ...record, id: normalizeDatabaseOfferId(record.id) } as unknown as OfferRow;
    });
    rows.push(...chunk);
    if (chunk.length < CHUNK_SIZE) break;
    offset += CHUNK_SIZE;
  }
  return rows;
}

export async function loadPublicCategoryOffers(
  categoryId: string,
  todayYmd: string,
  subcategoryId?: string,
) {
  const raw = await readVisibleOffers();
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
