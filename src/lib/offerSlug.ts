import type { OfferRow } from "@/lib/offerDisplay";
import { displayNameFromOffer } from "@/domain/offers/normalizeName";
import { formatOfferPackaging } from "@/lib/offerPackaging";
import { isDecimalOfferId } from "@/lib/offerId";

/**
 * Čitelný segment URL pro letákovou nabídku (SEO).
 * Jednoznačnost zajišťuje koncové `-{id}` — bez sloupce slug v DB jinak nelze spolehlivě párovat.
 */
export function slugifySegment(raw: string): string {
  return raw
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .replace(/-+/g, "-")
    .slice(0, 96)
    .replace(/-+$/g, "");
}

function packBitsForSlug(offer: OfferRow): string {
  return formatOfferPackaging(offer) ?? "";
}

/**
 * Detail nabídky v rámci Hledání (`?nabidka=`), ne samostatná top-level stránka.
 */
export function hledaniOfferDetailHref(slug: string): string {
  return `/hledani?nabidka=${encodeURIComponent(slug)}`;
}

/** Kanonická URL konkrétní nabídky. */
export function offerDetailPath(slug: string): string {
  return `/nabidky/${encodeURIComponent(slug)}`;
}

/**
 * Kanonický produktový slug. Koncové ID je pouze stabilní databázová kotva;
 * obchod z URL záměrně vynecháváme, protože stránka porovnává produkt napříč obchody.
 */
export function buildProductSlug(offer: OfferRow): string {
  const name = displayNameFromOffer(offer);
  const pack = packBitsForSlug(offer);
  const base = slugifySegment([name, pack].filter(Boolean).join(" "));
  return `${base || "produkt"}-${String(offer.id)}`;
}

export function productDetailPath(slug: string): string {
  return `/produkt/${encodeURIComponent(slug)}`;
}

/**
 * `/nabidky/{base}-{id}` — příklad: syr-apetito-45-100g-kaufland-553
 */
export function buildOfferSlug(offer: OfferRow): string {
  const name = displayNameFromOffer(offer);
  const pack = packBitsForSlug(offer);
  const store = offer.store_id != null ? String(offer.store_id) : "";
  const base = slugifySegment([name, pack, store].filter(Boolean).join(" "));
  const id = String(offer.id);
  return `${base || "nabidka"}-${id}`;
}

/** Vytáhne z konce slug parametru číselné id nabídky. */
export function parseOfferIdFromSlugParam(slug: string): string | null {
  const m = slug.trim().match(/^[a-z0-9]+(?:-[a-z0-9]+)*-(\d+)$/i);
  const id = m?.[1] ?? "";
  return isDecimalOfferId(id) ? id : null;
}

/**
 * H2 pod H1: název položky z letáku + balení (např. „Sýr … · 100 g“).
 */
export function formatOfferHeadingSubtitle(offer: OfferRow): string {
  const name = displayNameFromOffer(offer);
  const pack = packBitsForSlug(offer);
  if (!pack.trim()) return name;
  return `${name} · ${pack}`;
}
