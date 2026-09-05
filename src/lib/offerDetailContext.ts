import { canonicalProductKeyForOffer } from "@/domain/offers/normalizeName";
import { promoTypeLabelCs, resolveOfferPrice } from "@/domain/offers/priceModel";
import {
  comparableUnitPriceForPrice,
  hasConsistentComparablePackage,
  resolveComparableUnitBaseAndQty,
} from "@/lib/comparableUnitPrice";
import { isDbTrue, type OfferRow } from "@/lib/offerDisplay";
import {
  resolveOfferImageDecision,
  type OfferImageConfidence,
  type OfferImageSource,
} from "@/lib/offerImageTrust";
import { getOfferPackagingPresentation } from "@/lib/offerPackaging";
import { buildOfferSlug, offerDetailPath } from "@/lib/offerSlug";
import { parsePrice } from "@/lib/parsePrice";
import { formatStoreDisplayName } from "@/lib/storeDisplayName";

export type OfferDetailContextCard = {
  offerId: string;
  canonicalPath: string;
  storeId?: string;
  storeName: string;
  name: string;
  packaging: string | null;
  imageUrl: string | null;
  imageConfidence: OfferImageConfidence;
  imageSource: OfferImageSource;
  mainPriceKc: number;
  referencePriceKc: number | null;
  savingsKc: number | null;
  savingsPercent: number | null;
  unitPriceKc: number | null;
  unitLabel: string | null;
  loyaltyPriceKc: number | null;
  promoLabel: string | null;
  validFrom: string | null;
  validTo: string | null;
  sourceType?: string | null;
  leafletId?: string | null;
};

export type OfferDetailContext = {
  comparableOffers: OfferDetailContextCard[];
};

function textOrNull(value: unknown): string | null {
  const text = String(value ?? "").trim();
  return text === "" ? null : text;
}

function normalizeUnitLabel(value: string | null): string | null {
  const match = textOrNull(value)?.match(/^CZK\s*\/\s*(kg|g|l|ml|ks)$/i);
  return match ? `Kč / ${match[1]!.toLowerCase()}` : null;
}

export function mapOfferToDetailContextCard(
  offer: OfferRow,
  todayYmd: string,
): OfferDetailContextCard | null {
  const price = resolveOfferPrice(offer, "comparison", todayYmd);
  const mainPriceKc = price.effectivePrice;
  if (
    mainPriceKc == null ||
    price.validityState !== "active" ||
    price.blockedReasons.includes("price_public_blocked") ||
    price.blockedReasons.includes("critical_price_anomaly") ||
    price.blockedReasons.includes("no_valid_price")
  ) {
    return null;
  }

  const presentation = getOfferPackagingPresentation(offer);
  const unit = comparableUnitPriceForPrice(offer, mainPriceKc);
  const savingsKc = price.savingsAmount;
  const savingsPercent =
    savingsKc != null && price.referencePrice != null && price.referencePrice > 0
      ? Math.round((savingsKc / price.referencePrice) * 100)
      : null;
  const slug = buildOfferSlug(offer);
  const image = resolveOfferImageDecision(offer);

  return {
    offerId: String(offer.id),
    canonicalPath: offerDetailPath(slug),
    storeId: String(offer.store_id ?? ""),
    storeName: formatStoreDisplayName(offer.store_id),
    name: presentation.name,
    packaging: presentation.packaging,
    imageUrl: image.displayUrl,
    imageConfidence: image.confidence,
    imageSource: image.source,
    mainPriceKc,
    referencePriceKc: price.referencePrice,
    savingsKc,
    savingsPercent,
    unitPriceKc: unit.value,
    unitLabel: normalizeUnitLabel(unit.unitLabel),
    loyaltyPriceKc: isDbTrue(offer.has_loyalty_card_price)
      ? parsePrice(offer.price_with_loyalty_card)
      : null,
    promoLabel: promoTypeLabelCs(offer.promo_type) ?? null,
    validFrom: textOrNull(offer.valid_from),
    validTo: textOrNull(offer.valid_to),
    sourceType: textOrNull(offer.source_type),
    leafletId: textOrNull(offer.leaflet_id),
  };
}

function normalizedKey(value: unknown): string {
  return String(value ?? "").trim().toLowerCase();
}

/**
 * Sjednotí historické varianty klíče a odstraní pouze koncovou deklaraci
 * balení. Balení se vždy ověřuje samostatně ze strukturovaných polí.
 */
export function normalizedProductFamilyKey(value: unknown): string {
  let key = normalizedKey(value)
    .normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .replace(/[|_\-]+/g, " ")
    .replace(/,/g, ".")
    .replace(/\s+/g, " ")
    .trim();
  key = key.replace(/(?:^|\s)\d+(?:\.\d+)?\s*(?:kg|g|l|ml|ks)\s*$/i, "");
  return key.replace(/\s+/g, " ").trim();
}

/** Rodinný klíč má přednost; textový fallback je povolen jen při chybějícím klíči. */
export function hasSameProductIdentity(
  currentOffer: OfferRow,
  candidate: OfferRow,
): boolean {
  if (String(currentOffer.id) === String(candidate.id)) return false;
  const currentFamily = normalizedProductFamilyKey(currentOffer.product_family_key);
  const candidateFamily = normalizedProductFamilyKey(candidate.product_family_key);
  if (currentFamily && candidateFamily) return currentFamily === candidateFamily;

  const currentName = canonicalProductKeyForOffer(currentOffer);
  const candidateName = canonicalProductKeyForOffer(candidate);
  if (!currentName || currentName !== candidateName) return false;

  const currentCategory = normalizedKey(currentOffer.category);
  const candidateCategory = normalizedKey(candidate.category);
  return !currentCategory || !candidateCategory || currentCategory === candidateCategory;
}

/** Stejný fyzikální typ a stejné celkové množství po převodu kg↔g / l↔ml. */
export function hasSameComparablePackage(
  currentOffer: OfferRow,
  candidate: OfferRow,
): boolean {
  if (
    !hasConsistentComparablePackage(currentOffer) ||
    !hasConsistentComparablePackage(candidate)
  ) {
    return false;
  }
  const currentUnit = resolveComparableUnitBaseAndQty(currentOffer);
  const candidateUnit = resolveComparableUnitBaseAndQty(candidate);
  if (
    currentUnit == null ||
    candidateUnit == null ||
    currentUnit.base !== candidateUnit.base
  ) {
    return false;
  }
  const tolerance = Math.max(0.001, currentUnit.qty * 0.001);
  return Math.abs(currentUnit.qty - candidateUnit.qty) <= tolerance;
}

export function isCompatibleComparableOffer(
  currentOffer: OfferRow,
  candidate: OfferRow,
): boolean {
  return (
    hasSameProductIdentity(currentOffer, candidate) &&
    hasSameComparablePackage(currentOffer, candidate)
  );
}

export function buildOfferDetailContext(
  currentOffer: OfferRow,
  candidates: OfferRow[],
  todayYmd: string,
): OfferDetailContext {
  const used = new Set<string>([String(currentOffer.id)]);
  const comparableOffers = candidates
    .filter((offer) => isCompatibleComparableOffer(currentOffer, offer))
    .map((offer) => mapOfferToDetailContextCard(offer, todayYmd))
    .filter((card): card is OfferDetailContextCard => card != null)
    .sort(
      (a, b) =>
        (a.unitPriceKc ?? Number.POSITIVE_INFINITY) -
          (b.unitPriceKc ?? Number.POSITIVE_INFINITY) ||
        a.mainPriceKc - b.mainPriceKc ||
        (a.validTo ?? "9999-12-31").localeCompare(b.validTo ?? "9999-12-31") ||
        a.storeName.localeCompare(b.storeName, "cs") ||
        a.offerId.localeCompare(b.offerId),
    )
    .filter((card) => {
      if (used.has(card.offerId)) return false;
      used.add(card.offerId);
      return true;
    });

  return { comparableOffers };
}
