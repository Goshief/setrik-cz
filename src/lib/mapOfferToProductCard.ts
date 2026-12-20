import { formatDateCs, type OfferRow } from "@/lib/offerDisplay";
import { offerCardMapKey } from "@/lib/offerId";
import type { ProductCardData } from "@/components/prehled/types";
import { formatStoreDisplayName } from "@/lib/storeDisplayName";
import { mapRawCategoryToCanonical, canonicalCategoryLabel } from "@/domain/offers/categoryTaxonomy";
import {
  assignPrehledSection,
  buildRecommendationEvidence,
} from "@/domain/offers/recommendation";
import { promoTypeLabelCs, resolveOfferPrice } from "@/domain/offers/priceModel";
import { displayNameFromOffer } from "@/domain/offers/normalizeName";
import {
  offerImageFallbackUrl,
  resolveOfferImageDecision,
  type OfferImageDecision,
} from "@/lib/offerImageTrust";
import { buildOfferSlug, offerDetailPath } from "@/lib/offerSlug";
import { comparableUnitPriceFromOffer } from "@/lib/comparableUnitPrice";

export function resolveOfferCardImageUrl(offer: OfferRow): string | null {
  return resolveOfferImageDecision(offer).displayUrl;
}

/** Přidá `card_image_url` na serveru (env má Supabase URL spolehlivě dostupné). */
export function enrichOffersWithCardImageUrls(offers: OfferRow[]): OfferRow[] {
  return offers.map((offer) => {
    const image = resolveOfferImageDecision(offer);
    return {
      ...offer,
      card_image_url: image.displayUrl,
      card_image_fallback_url: offerImageFallbackUrl(image, offer),
      card_image_confidence: image.confidence,
      card_image_source: image.source,
      card_image_reason: image.reason,
    };
  });
}

/**
 * Nabídka z DB → karta přehledu (jen po proběhnutí user-facing pipeline).
 */
/**
 * Server může předat předpočítané karty (serializovatelné URL obrázků);
 * jinak se doplní z `offer` na klientovi.
 */
export function cardForOfferFromServerMap(
  offer: OfferRow,
  fallbackIndex: number,
  dataAsOfYmd: string,
  map: Record<string, ProductCardData> | null | undefined,
): ProductCardData {
  const k = offerCardMapKey(offer);
  const fromMap = map?.[k];
  if (fromMap) return fromMap;
  return mapOfferRowToProductCard(offer, fallbackIndex, dataAsOfYmd);
}

export function mapOfferRowToProductCard(
  offer: OfferRow,
  _index: number,
  dataAsOfYmd?: string,
): ProductCardData {
  const priceModel = resolveOfferPrice(offer, "display", dataAsOfYmd);
  const currentPrice = priceModel.effectivePrice ?? 0;
  const originalPrice = priceModel.referencePrice ?? currentPrice;
  const hasSale = priceModel.savingsAmount != null && priceModel.savingsAmount > 0;
  const isLoyaltyPrice = priceModel.requiresLoyaltyCard;
  const isSalePrice = priceModel.effectivePriceRole === "sale";

  const priceExplainShort =
    priceModel.sourceField === "price_with_loyalty_card"
      ? "Cena na letáku (price_total) a nižší platba se zákaznickou kartou (price_with_loyalty_card)."
      : priceModel.sourceField === "price_after_sale"
        ? "Akční cena (price_after_sale) oproti hlavní částce u položky (price_total)."
        : priceModel.sourceField === "price_corrected_total"
          ? "Opravená cena nabídky (price_corrected_total)."
          : priceModel.referencePrice != null
            ? "Sleva proti běžné ceně (price_standard oproti price_total z letáku)."
            : "Hlavní cena z letáku (price_total).";

  const promoBadgeLabel = promoTypeLabelCs(offer.promo_type);

  const promoHint = isLoyaltyPrice
    ? "Nižší částku zaplatíš se zákaznickou kartou oproti ceně na letáku."
    : undefined;

  const primaryPriceLabel = isLoyaltyPrice
    ? "Platíš s kartou"
    : hasSale
        ? "Po slevě"
        : "Cena";

  const validTo = offer.valid_to ? formatDateCs(offer.valid_to) : undefined;
  const validFrom = offer.valid_from ? formatDateCs(offer.valid_from) : undefined;
  const reviewReason = String(offer.review_reason ?? "").toLowerCase();

  const oftenDiscountedVerified = reviewReason.includes("often_discount_verified");

  const saleSoon = priceModel.validityState === "future";

  let status: ProductCardData["status"];
  if (!priceModel.isPubliclyUsable) {
    status = "not-worth";
  } else if (saleSoon) {
    status = "wait";
  } else if (hasSale) {
    status = "buy";
  } else if (priceModel.validityState === "active") {
    status = "wait";
  } else {
    status = "not-worth";
  }

  const evidence = buildRecommendationEvidence(offer);
  const prehledSection = assignPrehledSection(offer, hasSale, oftenDiscountedVerified);

  const discountPercent =
    priceModel.savingsAmount != null && priceModel.referencePrice != null
      ? Math.round((priceModel.savingsAmount / priceModel.referencePrice) * 100)
      : undefined;

  const canonical = mapRawCategoryToCanonical(offer.category);
  const offerSlug = buildOfferSlug(offer);

  const image: OfferImageDecision =
    offer.card_image_reason !== undefined
      ? {
          displayUrl: offer.card_image_url ?? null,
          candidateUrl: offer.card_image_fallback_url ?? null,
          confidence: (offer.card_image_confidence ??
            "missing") as OfferImageDecision["confidence"],
          source: (offer.card_image_source ??
            "none") as OfferImageDecision["source"],
          reason: offer.card_image_reason ?? "",
        }
      : resolveOfferImageDecision(offer);

  const comparableUnitPrice = comparableUnitPriceFromOffer(offer);

  return {
    id: String(offer.id),
    name: displayNameFromOffer(offer),
    store: formatStoreDisplayName(offer.store_id),
    imageUrl: image.displayUrl,
    imageFallbackUrl: offerImageFallbackUrl(image, offer),
    imageConfidence: image.confidence,
    imageSource: image.source,
    originalPrice,
    currentPrice,
    hasSale,
    primaryPriceLabel,
    afterSalePrice: isSalePrice ? priceModel.effectivePrice : null,
    showAfterSaleLine: false,
    loyaltyPrice: isLoyaltyPrice ? priceModel.effectivePrice : null,
    hasLoyaltyCard: priceModel.requiresLoyaltyCard,
    showLoyaltyLine: false,
    validUntil: validTo,
    validFrom,
    unitPriceValue: comparableUnitPrice.value,
    unitPriceUnit: comparableUnitPrice.unitLabel,
    status,
    oftenDiscounted: oftenDiscountedVerified,
    saleSoon,
    offerIdRaw: String(offer.id),
    detailSlug: offerSlug,
    detailPath: String(offer.id).startsWith("page-note-") && typeof offer.verifiedPath === "string" && offer.verifiedPath.startsWith("/letaky/")
      ? offer.verifiedPath : offerDetailPath(offerSlug),
    categoryRaw: offer.category ?? null,
    canonicalCategoryLabel: canonicalCategoryLabel(canonical),
    storeIdRaw: offer.store_id != null ? String(offer.store_id) : null,
    nameHint:
      (offer.extracted_name ?? offer.normalized_name ?? undefined) ?? undefined,
    promoBadge: promoBadgeLabel,
    promoHint,
    recommendationReason: evidence.cardLine,
    reasonCode: evidence.reasonCode,
    referencePrice: priceModel.referencePrice ?? undefined,
    discountPercent,
    priceExplainShort,
    prehledSection,
    dataAsOfYmd,
    reviewStatus: offer.review_status ?? null,
    sourceTable: offer.source_table ?? null,
  };
}
