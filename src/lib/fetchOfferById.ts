import type { OfferRow } from "@/lib/offerDisplay";
import { loadOfferDetailById } from "@/lib/loadOfferDetail";

/**
 * Kompatibilní adapter pro starší call sites.
 *
 * Nová detailová route používá přímo `loadOfferDetailById()`, protože potřebuje
 * rozlišit 404, unavailable, expired a DB chybu. Adapter DB chybu již netají
 * jako nenalezený řádek.
 */
export async function fetchOfferById(id: string): Promise<OfferRow | null> {
  const result = await loadOfferDetailById(id);
  if (result.kind === "found" || result.kind === "expired") {
    return result.viewModel.shopping.offer;
  }
  if (result.kind === "error") {
    throw new Error(`OFFER_DETAIL_LOAD_FAILED:${result.error.code}`);
  }
  return null;
}
