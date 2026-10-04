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
import { getSupabaseAdmin } from "@/lib/supabaseAdmin";

const CHUNK_SIZE = 500;
const MAX_CHUNKS = 8;

function catalogErrorMessage(error: unknown): string {
  if (error instanceof Error) return error.message;
  if (error && typeof error === "object" && "message" in error) {
    const message = (error as { message?: unknown }).message;
    if (typeof message === "string" && message.trim()) return message;
  }
  return "offers_visible_read_failed";
}

async function readVisibleOffers(): Promise<OfferRow[]> {
  // Veřejný katalog čte service role, stejně jako /akce. Anon klíč na
  // offers_visible dostává 42501 a shodil celou stránku kategorie.
  const supabase = getSupabaseAdmin();
  const rows: OfferRow[] = [];
  let offset = 0;
  for (let chunkIndex = 0; chunkIndex < MAX_CHUNKS; chunkIndex += 1) {
    const { data, error } = await supabase
      .from("offers_visible")
      .select("*")
      .eq("is_active_today", true)
      .order("id", { ascending: true })
      .range(offset, offset + CHUNK_SIZE - 1);
    if (error) throw new Error(catalogErrorMessage(error));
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
  try {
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
      unavailable: false,
    };
  } catch (error) {
    console.error(
      "[slevy] category catalog unavailable:",
      error instanceof Error ? error.message : "unknown",
    );
    return {
      offers: [],
      dataAsOfYmd: todayYmd,
      unavailable: true,
    };
  }
}
