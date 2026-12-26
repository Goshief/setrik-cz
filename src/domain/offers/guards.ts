import { parseOfferDateYmd, type OfferRow } from "@/lib/offerDisplay";
import { parsePrice } from "@/lib/parsePrice";
import { isPublishedForUserFacing } from "./pipeline";
import type { OfferPipelineMode } from "./env";

/** Nabídka má platný interval (valid_from a případně valid_to) vůči dnešku. */
export function isOfferExpiredOnDate(offer: OfferRow, todayYmd: string): boolean {
  const from = parseOfferDateYmd(offer.valid_from);
  const to = parseOfferDateYmd(offer.valid_to);
  if (!from) return true;
  if (from > todayYmd) return false;
  if (to != null && to < todayYmd) return true;
  return false;
}

export function isOfferFutureOnDate(offer: OfferRow, todayYmd: string): boolean {
  const from = parseOfferDateYmd(offer.valid_from);
  return from != null && from > todayYmd;
}

export function hasValidDateRange(offer: OfferRow): boolean {
  const from = parseOfferDateYmd(offer.valid_from);
  const to = parseOfferDateYmd(offer.valid_to);
  if (!from) return false;
  if (to != null && to < from) return false;
  return true;
}

/** Konzistentní cena (hlavní cena musí být kladná). */
export function hasValidPrice(offer: OfferRow): boolean {
  return parsePrice(offer.price_total) != null;
}

export function hasValidPublicIdentity(offer: OfferRow): boolean {
  const hasName = [offer.extracted_name, offer.normalized_name].some(
    (value) => String(value ?? "").trim().length > 0,
  );
  const store = String(offer.store_id ?? "").trim();
  return hasName && store.length > 0;
}

export type OfferBlockReason =
  | "expired"
  | "future"
  | "pipeline_not_published"
  | "invalid_dates"
  | "invalid_price"
  | "invalid_identity";

export function guardUserFacingOffer(
  offer: OfferRow,
  todayYmd: string,
  pipelineMode: OfferPipelineMode,
  includeFuture = false,
): { ok: true } | { ok: false; reason: OfferBlockReason } {
  if (!hasValidDateRange(offer)) {
    return { ok: false, reason: "invalid_dates" };
  }
  if (!hasValidPrice(offer)) {
    return { ok: false, reason: "invalid_price" };
  }
  if (!hasValidPublicIdentity(offer)) {
    return { ok: false, reason: "invalid_identity" };
  }
  if (!includeFuture && isOfferFutureOnDate(offer, todayYmd)) {
    return { ok: false, reason: "future" };
  }
  if (isOfferExpiredOnDate(offer, todayYmd)) {
    return { ok: false, reason: "expired" };
  }
  if (!isPublishedForUserFacing(offer, pipelineMode)) {
    return { ok: false, reason: "pipeline_not_published" };
  }
  return { ok: true };
}

/** Centrální „tvrdý“ filtr před uživatelským feedem / AI. */
export function filterUserFacingOffers(
  offers: OfferRow[],
  todayYmd: string,
  pipelineMode: OfferPipelineMode,
  includeFuture = false,
): { ok: OfferRow[]; blocked: number; byReason: Record<OfferBlockReason, number> } {
  const ok: OfferRow[] = [];
  let blocked = 0;
  const byReason: Record<OfferBlockReason, number> = {
    expired: 0,
    future: 0,
    pipeline_not_published: 0,
    invalid_dates: 0,
    invalid_price: 0,
    invalid_identity: 0,
  };

  for (const o of offers) {
    const g = guardUserFacingOffer(o, todayYmd, pipelineMode, includeFuture);
    if (g.ok) {
      ok.push(o);
    } else {
      blocked += 1;
      byReason[g.reason] += 1;
    }
  }

  return { ok, blocked, byReason };
}
