import { isDbTrue, parseOfferDateYmd, type OfferRow } from "@/lib/offerDisplay";
import {
  OFFER_FRESHNESS_LABEL_COMING_SOON,
  OFFER_FRESHNESS_LABEL_NEW_IN_PROMO,
  OFFER_FRESHNESS_LABEL_TODAY,
} from "@/lib/offerFreshnessLabelCopy";
import { PRODUCT_TIMEZONE, localYmd } from "@/lib/promotionExpiry";

const FRESHNESS_RECENT_DAYS = 3;

function daysSinceYmd(fromYmd: string, todayYmd: string): number | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(fromYmd) || !/^\d{4}-\d{2}-\d{2}$/.test(todayYmd)) {
    return null;
  }
  const from = Date.UTC(
    Number(fromYmd.slice(0, 4)),
    Number(fromYmd.slice(5, 7)) - 1,
    Number(fromYmd.slice(8, 10)),
  );
  const today = Date.UTC(
    Number(todayYmd.slice(0, 4)),
    Number(todayYmd.slice(5, 7)) - 1,
    Number(todayYmd.slice(8, 10)),
  );
  return Math.round((today - from) / 86400000);
}

type FreshnessInput = Pick<OfferRow, "valid_from"> & {
  is_future?: unknown;
  /** Optional freshness timestamps as fallbacks (ISO string or date-only). */
  published_at?: unknown;
  created_at?: unknown;
};

function resolveFreshnessTimestampYmd(offer: FreshnessInput): string | null {
  const record = offer as unknown as Record<string, unknown>;
  return (
    parseOfferDateYmd(offer.valid_from) ??
    parseOfferDateYmd(record.published_at) ??
    parseOfferDateYmd(record.publishedAt) ??
    parseOfferDateYmd(record.created_at) ??
    parseOfferDateYmd(record.createdAt) ??
    null
  );
}

/**
 * Short public label for recently started leaflet promos.
 * Signal priority: `valid_from` → `published_at` → `created_at`.
 * Returns null when the offer is not considered fresh.
 */
export function resolveOfferFreshnessLabel(
  offer: FreshnessInput,
  options: { todayYmd?: string } = {},
): string | null {
  const todayYmd = options.todayYmd ?? localYmd(new Date(), PRODUCT_TIMEZONE);
  const fromYmd = resolveFreshnessTimestampYmd(offer);
  if (!fromYmd) {
    return isDbTrue(offer.is_future) ? OFFER_FRESHNESS_LABEL_COMING_SOON : null;
  }

  if (fromYmd > todayYmd) {
    return OFFER_FRESHNESS_LABEL_COMING_SOON;
  }

  const ageDays = daysSinceYmd(fromYmd, todayYmd);
  if (ageDays == null) return null;
  if (ageDays === 0) return OFFER_FRESHNESS_LABEL_TODAY;
  if (ageDays > 0 && ageDays <= FRESHNESS_RECENT_DAYS) {
    return OFFER_FRESHNESS_LABEL_NEW_IN_PROMO;
  }
  return null;
}
