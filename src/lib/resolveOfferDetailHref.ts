import type { OfferRow } from "@/lib/offerDisplay";
import { buildOfferSlug, hledaniOfferDetailHref } from "@/lib/offerSlug";

const INVALID_HREFS = new Set(["", "#", "undefined", "null"]);

/** Platný href pro navigaci z offer karty (interní nebo externí). */
export function isValidOfferHref(href: string | null | undefined): href is string {
  if (typeof href !== "string") return false;
  const trimmed = href.trim();
  return trimmed.length > 0 && !INVALID_HREFS.has(trimmed);
}

export function isExternalOfferHref(href: string): boolean {
  return /^https?:\/\//i.test(href.trim());
}

/** Kanonický detail: `/hledani?nabidka={slug}`. */
export function resolveOfferDetailHref(offer: OfferRow): string {
  return hledaniOfferDetailHref(buildOfferSlug(offer));
}

export function resolveOfferDetailHrefFromParts(input: {
  offer?: OfferRow | null;
  detailPath?: string | null;
  detailHref?: string | null;
  offerId?: string | number | null;
}): string {
  if (isValidOfferHref(input.detailPath)) return input.detailPath.trim();
  if (isValidOfferHref(input.detailHref)) return input.detailHref.trim();
  if (input.offer) return resolveOfferDetailHref(input.offer);
  const id = input.offerId != null ? String(input.offerId).trim() : "";
  if (id) return `/nabidka/${encodeURIComponent(id)}`;
  return "/hledani";
}
