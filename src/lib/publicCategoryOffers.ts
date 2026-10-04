import {
  offerMatchesPublicRetailCategory,
  offerMatchesPublicRetailSubcategory,
} from "@/domain/offers/publicRetailTaxonomy";
import { loadPreparedPublicOffers } from "@/lib/akceOffersPage";
import { enrichOffersWithCardImageUrls } from "@/lib/mapOfferToProductCard";

/**
 * Kategorie slev používají stejné serverové čtení aktivního katalogu jako /akce.
 * Přímý dotaz přes anonymní klíč Postgres odmítá a shodil stránku.
 */
export async function loadPublicCategoryOffers(
  categoryId: string,
  todayYmd: string,
  subcategoryId?: string,
) {
  try {
    const prepared = await loadPreparedPublicOffers(todayYmd);
    const categoryOffers = prepared.offers.filter((offer) =>
      offerMatchesPublicRetailCategory(offer, categoryId),
    );
    const active = subcategoryId
      ? categoryOffers.filter((offer) =>
          offerMatchesPublicRetailSubcategory(offer, categoryId, subcategoryId),
        )
      : categoryOffers;
    return {
      offers: enrichOffersWithCardImageUrls(active),
      dataAsOfYmd: prepared.dataAsOfYmd,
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
