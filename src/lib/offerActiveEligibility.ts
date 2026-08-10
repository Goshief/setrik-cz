import type { OfferRow } from "@/lib/offerDisplay";
import { isDbTrue, parseOfferDateYmd } from "@/lib/offerDisplay";

/**
 * Whether a row from `offers_visible` should be treated as active for public feeds.
 * `is_active_today=false` alone must not hide offers that are still inside valid_from/valid_to.
 * Date-only DB values are inclusive for the whole catalog day; parsing `valid_to`
 * as midnight would expire every offer on its last valid day.
 */
export function isOfferRowActiveForFeed(
  row: OfferRow | Record<string, unknown>,
  nowMs: number = Date.now(),
): boolean {
  const record = row as Record<string, unknown>;

  if (isDbTrue(record.is_active_today)) return true;

  const todayYmd = new Date(nowMs).toISOString().slice(0, 10);
  const validFrom = parseOfferDateYmd(record.valid_from);
  const validTo = parseOfferDateYmd(record.valid_to);

  if (validFrom != null && validFrom > todayYmd) {
    return false;
  }

  if (validTo != null && validTo < todayYmd) {
    return false;
  }

  if (record.is_active_today === false || String(record.is_active_today).toLowerCase() === "false") {
    // `offers_visible` can lag in computed flags; do not hide rows unless we can prove expiry.
    if (validTo == null) return true;
    return validTo >= todayYmd;
  }

  return true;
}
