import type { OfferRow } from "@/lib/offerDisplay";
import { displayNameFromOffer } from "@/domain/offers/normalizeName";
import { formatOfferPackaging } from "@/lib/offerPackaging";
import { stripTrailingPackSizeFromName } from "@/lib/offerNamePackHints";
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

// Keep promotional copy out of URLs without changing displayed names or prices.
function slugIdentity(offer: OfferRow): string {
  const raw = displayNameFromOffer(offer);
  const marker = /(?:\bcena\s+za\b|\bmax\.?\s*\d+\s*(?:balen[íi]|ks|kus[ůu])(?=$|[^\p{L}\p{N}])|\d+\s*\+\s*\d+\s+zdarma\b|při\s+(?:koupi|nákupu)\b|baleno\s+v\s+ochranné\s+atmosféře|(?:sací výkon|točivý moment|příkon|napětí|max\. podtlak|rychlost řetězu)\s*:)/iu;
  const match = marker.exec(raw);
  const name = (match ? raw.slice(0, match.index) : raw).replace(/[\s·|,;:•–—-]+$/gu, "").trim();
  const clean = stripTrailingPackSizeFromName(name) ?? name;
  const pack = match && /cena\s+za/i.test(match[0]) ? "" : packBitsForSlug(offer);
  const nameSlug = slugifySegment(clean);
  const packSlug = slugifySegment(pack);
  return [nameSlug, packSlug && !nameSlug.endsWith("-" + packSlug) && nameSlug !== packSlug ? packSlug : ""].filter(Boolean).join("-");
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
  const base = slugifySegment(slugIdentity(offer));
  return `${base || "produkt"}-${String(offer.id)}`;
}

export function productDetailPath(slug: string): string {
  return `/produkt/${encodeURIComponent(slug)}`;
}

/**
 * `/nabidky/{base}-{id}` — příklad: syr-apetito-45-100g-kaufland-553
 */
export function buildOfferSlug(offer: OfferRow): string {
  const store = slugifySegment(offer.store_id != null ? String(offer.store_id) : "");
  const name = slugIdentity(offer).slice(0, Math.max(1, 96 - (store ? store.length + 1 : 0))).replace(/-+$/g, "");
  const base = [name, store].filter(Boolean).join("-");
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
