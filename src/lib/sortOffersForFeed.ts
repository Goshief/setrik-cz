import type { OfferRow } from "@/lib/offerDisplay";
import { savingsVersusReferenceKc } from "@/lib/shoppingListOfferBestPrice";
import type { FeedSortMode } from "@/lib/feedSort";
import { stableOfferIdString } from "@/lib/offerId";

function ymdSlice(v: unknown): string {
  if (v == null || v === "") return "";
  return String(v).trim().slice(0, 10);
}

function compareOfferIdDesc(a: OfferRow, b: OfferRow): number {
  const aId = stableOfferIdString(a.id);
  const bId = stableOfferIdString(b.id);
  if (aId === bId) return 0;
  if (!aId) return 1;
  if (!bId) return -1;
  if (aId.length !== bId.length) return bId.length - aId.length;
  return bId.localeCompare(aId);
}

/**
 * Po user-facing pipeline — sjednocené řazení podle zvoleného režimu.
 * U `savings_desc` musí být vstup větší vzorek řádků z DB (např. 500), pak se ořízne na 200.
 */
export function sortOffersForFeedMode(
  offers: OfferRow[],
  sort: FeedSortMode,
): OfferRow[] {
  const copy = [...offers];
  switch (sort) {
    case "savings_desc":
      copy.sort(
        (a, b) =>
          savingsVersusReferenceKc(b) - savingsVersusReferenceKc(a) ||
          compareOfferIdDesc(a, b),
      );
      return copy;
    case "valid_to_asc":
      copy.sort((a, b) => {
        const ta = ymdSlice(a.valid_to);
        const tb = ymdSlice(b.valid_to);
        if (!ta && !tb) return compareOfferIdDesc(a, b);
        if (!ta) return 1;
        if (!tb) return -1;
        return ta.localeCompare(tb) || compareOfferIdDesc(a, b);
      });
      return copy;
    case "store_asc":
      copy.sort(
        (a, b) =>
          String(a.store_id ?? "").localeCompare(
            String(b.store_id ?? ""),
            "cs",
          ) || compareOfferIdDesc(a, b),
      );
      return copy;
    case "date_desc":
      copy.sort((a, b) => {
        const ta = ymdSlice(a.valid_from);
        const tb = ymdSlice(b.valid_from);
        return tb.localeCompare(ta) || compareOfferIdDesc(a, b);
      });
      return copy;
    default:
      return copy;
  }
}
