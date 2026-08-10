import { formatDateCs, type OfferRow } from "@/lib/offerDisplay";
import { formatStoreDisplayName } from "@/lib/storeDisplayName";
import { buildOfferSlug, hledaniOfferDetailHref } from "@/lib/offerSlug";
import { buildOfferPriceSourceOfTruth } from "@/domain/offers/priceSourceOfTruth";
import { promoTypeLabelCs } from "@/domain/offers/priceModel";
import { normalizeBrandTypeValue } from "@/lib/brandTypePresentation";
import { getDefaultContentValue } from "@/lib/contentRegistry";
import { getDisplayTitle } from "@/lib/displayTitle";
import { resolveOfferImageDecision } from "@/lib/offerImageDecision";
import { detectPriceAnomaly } from "@/lib/priceAnomalyDetection";
import { promoBadgeGeneratorService } from "@/lib/promoBadgeGeneratorService";
import { badgeGuardrailValidator } from "@/lib/badgeGuardrailValidator";

export type OfferPresentationLabelMap = {
  pricePrimaryLabel: string;
  priceWithCardLabel: string;
  priceAfterSaleLabel: string;
  priceWithoutCardLabel: string;
  imagePlaceholderLabel: string;
  validUntilShortTemplate: string;
  validityUntilTemplate: string;
  validityFromTemplate: string;
  validityRangeTemplate: string;
  badgeLoyaltyLabel: string;
  badgeSaleFallbackLabel: string;
  badgeDefaultLabel: string;
  savingsPrefixLabel: string;
  priceMissingLabel: string;
  regularPricePrefixLabel: string;
  regularPriceMissingLabel: string;
  loyaltyLineLabel: string;
  unitPriceMissingLabel: string;
  validityMissingLabel: string;
};

export type OfferPresentationLabelOverrides = Partial<OfferPresentationLabelMap>;

export function buildOfferPresentationLabelOverridesFromContent(
  content: Record<string, string | null | undefined>,
): OfferPresentationLabelOverrides {
  return {
    pricePrimaryLabel: content["offer.card.price_primary_label"] ?? undefined,
    priceWithCardLabel: content["offer.card.price_with_card_label"] ?? undefined,
    priceAfterSaleLabel: content["offer.card.price_after_sale_label"] ?? undefined,
    priceWithoutCardLabel: content["offer.card.price_without_card_label"] ?? undefined,
    imagePlaceholderLabel: content["offer.card.image_placeholder_label"] ?? undefined,
    validUntilShortTemplate: content["offer.card.valid_until_short_label"] ?? undefined,
    validityUntilTemplate: content["offer.card.validity_until_label"] ?? undefined,
    validityFromTemplate: content["offer.card.validity_from_label"] ?? undefined,
    validityRangeTemplate: content["offer.card.validity_range_label"] ?? undefined,
    badgeLoyaltyLabel: content["offer.card.badge_loyalty_label"] ?? undefined,
    badgeSaleFallbackLabel: content["offer.card.badge_sale_fallback_label"] ?? undefined,
    badgeDefaultLabel: content["offer.card.badge_default_label"] ?? undefined,
    savingsPrefixLabel: content["offer.card.savings_prefix_label"] ?? undefined,
    priceMissingLabel: content["offer.card.price_missing_label"] ?? undefined,
    regularPricePrefixLabel:
      content["offer.card.regular_price_prefix_label"] ?? undefined,
    regularPriceMissingLabel:
      content["offer.card.regular_price_missing_label"] ?? undefined,
    loyaltyLineLabel: content["offer.card.loyalty_line_label"] ?? undefined,
    unitPriceMissingLabel: content["offer.card.unit_price_missing_label"] ?? undefined,
    validityMissingLabel: content["offer.card.validity_missing_label"] ?? undefined,
  };
}

export type OfferPresentationModel = {
  id: string;
  entityKey: string | null;
  title: string;
  store: string;
  storeIdRaw?: string | null;
  detailHref: string;
  imageUrl: string | null;
  hideImage: boolean;
  altText: string;
  currentPrice: number | null;
  originalPrice: number | null;
  loyaltyPrice: number | null;
  salePrice: number | null;
  hasComparableOriginal: boolean;
  hasCardPrice: boolean;
  priceLabel: string;
  savings: number | null;
  savingsPercent: number | null;
  validFrom: string | null;
  validTo: string | null;
  validFromRaw?: string | null;
  validToRaw?: string | null;
  promoBadge: string;
  promoBadgeType: string | null;
  promoBadgeConfidence: number | null;
  promoBadgeSource: string | null;
  promoBadgeReasonCodes: string[];
  cardHint: string;
  labels: OfferPresentationLabelMap;
  unitPriceValue: number | null;
  unitPriceUnit: string | null;
  packQuantity?: number | null;
  packUnit?: string | null;
  packUnitQuantity?: number | null;
  brandType: string | null;
  matchingExplanation: string | null;
  fieldMetadata: OfferRow["editorial_source_metadata"];
  seoTitle: string | null;
  seoDescription: string | null;
  seoKeywords: string[];
  searchKeywords: string[];
  manualRank?: number | null;
  sectionKey?: string | null;
  cardSize?: string | null;
  featured?: boolean;
  featuredPriority?: number | null;
  featuredSlotType?: string | null;
  featuredPlacement?: string | null;
  featuredStoreId?: string | null;
  featuredCategory?: string | null;
  featuredSubcategory?: string | null;
  featuredSegment?: string | null;
  featuredStartsAt?: string | null;
  featuredEndsAt?: string | null;
  featuredWindowLabel?: string | null;
  highlightColor?: string | null;
  whyShown?: string | null;
  titleSource?: string | null;
  titleConfidence?: number | null;
  titleOverride?: boolean;
};

const presentationModelCache = new WeakMap<OfferRow, OfferPresentationModel>();

export function buildOfferPresentationModel(offer: OfferRow): OfferPresentationModel {
  const cached = presentationModelCache.get(offer);
  if (cached) return cached;
  const model = buildOfferPresentationModelWithLabels(offer, {});
  presentationModelCache.set(offer, model);
  return model;
}

export function buildOfferPresentationModelWithLabels(
  offer: OfferRow,
  labelOverrides: OfferPresentationLabelOverrides = {},
): OfferPresentationModel {
  const priceTruth = buildOfferPriceSourceOfTruth(offer);
  const anomaly = detectPriceAnomaly(offer);
  const title = getDisplayTitle(offer);
  const rawImagePlaceholderLabel =
    offer.editorial_image_placeholder_label ??
    labelOverrides.imagePlaceholderLabel ??
    getDefaultContentValue("offer.card.image_placeholder_label");
  const imagePlaceholderLabel =
    rawImagePlaceholderLabel.trim().toLowerCase() === "bez obrazku"
      ? title
      : rawImagePlaceholderLabel;
  const labels: OfferPresentationLabelMap = {
    pricePrimaryLabel:
      offer.editorial_price_primary_label ??
      labelOverrides.pricePrimaryLabel ??
      getDefaultContentValue("offer.card.price_primary_label"),
    priceWithCardLabel:
      offer.editorial_price_with_card_label ??
      labelOverrides.priceWithCardLabel ??
      getDefaultContentValue("offer.card.price_with_card_label"),
    priceAfterSaleLabel:
      offer.editorial_price_after_sale_label ??
      labelOverrides.priceAfterSaleLabel ??
      getDefaultContentValue("offer.card.price_after_sale_label"),
    priceWithoutCardLabel:
      offer.editorial_price_without_card_label ??
      labelOverrides.priceWithoutCardLabel ??
      getDefaultContentValue("offer.card.price_without_card_label"),
    imagePlaceholderLabel,
    validUntilShortTemplate:
      offer.editorial_valid_until_short_template ??
      labelOverrides.validUntilShortTemplate ??
      getDefaultContentValue("offer.card.valid_until_short_label"),
    validityUntilTemplate:
      offer.editorial_validity_until_template ??
      labelOverrides.validityUntilTemplate ??
      getDefaultContentValue("offer.card.validity_until_label"),
    validityFromTemplate:
      offer.editorial_validity_from_template ??
      labelOverrides.validityFromTemplate ??
      getDefaultContentValue("offer.card.validity_from_label"),
    validityRangeTemplate:
      offer.editorial_validity_range_template ??
      labelOverrides.validityRangeTemplate ??
      getDefaultContentValue("offer.card.validity_range_label"),
    badgeLoyaltyLabel:
      labelOverrides.badgeLoyaltyLabel ??
      getDefaultContentValue("offer.card.badge_loyalty_label"),
    badgeSaleFallbackLabel:
      labelOverrides.badgeSaleFallbackLabel ??
      getDefaultContentValue("offer.card.badge_sale_fallback_label"),
    badgeDefaultLabel:
      labelOverrides.badgeDefaultLabel ??
      getDefaultContentValue("offer.card.badge_default_label"),
    savingsPrefixLabel:
      labelOverrides.savingsPrefixLabel ??
      getDefaultContentValue("offer.card.savings_prefix_label"),
    priceMissingLabel:
      labelOverrides.priceMissingLabel ??
      getDefaultContentValue("offer.card.price_missing_label"),
    regularPricePrefixLabel:
      labelOverrides.regularPricePrefixLabel ??
      getDefaultContentValue("offer.card.regular_price_prefix_label"),
    regularPriceMissingLabel:
      labelOverrides.regularPriceMissingLabel ??
      getDefaultContentValue("offer.card.regular_price_missing_label"),
    loyaltyLineLabel:
      labelOverrides.loyaltyLineLabel ??
      getDefaultContentValue("offer.card.loyalty_line_label"),
    unitPriceMissingLabel:
      labelOverrides.unitPriceMissingLabel ??
      getDefaultContentValue("offer.card.unit_price_missing_label"),
    validityMissingLabel:
      labelOverrides.validityMissingLabel ??
      getDefaultContentValue("offer.card.validity_missing_label"),
  };

  const currentPrice = priceTruth.currentPrice;
  const originalPrice = priceTruth.originalPrice;
  const savings =
    anomaly.publicBlocked ? null :
    originalPrice != null && currentPrice != null && originalPrice > currentPrice
      ? originalPrice - currentPrice
      : null;
  const priceLabel =
    priceTruth.finalDisplayRole === "after_sale"
      ? labels.priceAfterSaleLabel
      : labels.pricePrimaryLabel;

  const slug = buildOfferSlug(offer);
  const generatedBadge = badgeGuardrailValidator(
    offer,
    promoBadgeGeneratorService(offer),
  );
  const promoBadge = generatedBadge?.badgeText ?? promoTypeLabelCs(offer.promo_type) ?? "";
  const imageDecision = resolveOfferImageDecision(offer);

  return {
    id: String(offer.id),
    entityKey: offer.editorial_entity_key ?? null,
    title,
    store: offer.editorial_store_label ?? formatStoreDisplayName(offer.store_id),
    storeIdRaw: offer.store_id != null ? String(offer.store_id) : null,
    detailHref: hledaniOfferDetailHref(slug),
    imageUrl: imageDecision.primaryUrl,
    hideImage: offer.editorial_hide_image === true,
    altText: offer.editorial_alt_text ?? title,
    currentPrice,
    originalPrice,
    loyaltyPrice: priceTruth.loyaltyPrice,
    salePrice:
      !anomaly.publicBlocked && priceTruth.finalDisplayRole === "after_sale"
        ? priceTruth.effectivePrice
        : null,
    hasComparableOriginal:
      anomaly.publicBlocked ? false :
      originalPrice != null && currentPrice != null && originalPrice > currentPrice,
    hasCardPrice: priceTruth.hasCardPrice,
    priceLabel: anomaly.publicBlocked ? "Cena ke kontrole" : priceLabel,
    savings,
    savingsPercent: priceTruth.discountPercent,
    validFrom: offer.valid_from ? formatDateCs(offer.valid_from) : null,
    validTo: offer.valid_to ? formatDateCs(offer.valid_to) : null,
    validFromRaw: offer.valid_from ?? null,
    validToRaw: offer.valid_to ?? null,
    promoBadge,
    promoBadgeType: generatedBadge?.badgeType ?? null,
    promoBadgeConfidence: generatedBadge?.badgeConfidence ?? null,
    promoBadgeSource: generatedBadge?.badgeSource ?? null,
    promoBadgeReasonCodes: generatedBadge?.reasonCodes ?? [],
    cardHint:
      offer.editorial_card_hint ??
      (priceTruth.hasCardPrice ? labels.priceWithCardLabel : labels.priceWithoutCardLabel),
    labels,
    unitPriceValue: priceTruth.unitPrice,
    unitPriceUnit: priceTruth.unitPriceUnit,
    packQuantity:
      offer.pack_qty != null && Number.isFinite(Number(offer.pack_qty))
        ? Number(offer.pack_qty)
        : null,
    packUnit: offer.pack_unit ?? null,
    packUnitQuantity:
      offer.pack_unit_qty != null && Number.isFinite(Number(offer.pack_unit_qty))
        ? Number(offer.pack_unit_qty)
        : null,
    brandType: normalizeBrandTypeValue(offer.brand_type),
    matchingExplanation: offer.editorial_matching_explanation ?? null,
    fieldMetadata: offer.editorial_source_metadata,
    seoTitle: offer.seo_title ?? title,
    seoDescription: offer.seo_description ?? null,
    seoKeywords: offer.seo_keywords ?? [],
    searchKeywords: offer.search_keywords ?? [],
    manualRank: offer.editorial_manual_rank ?? null,
    sectionKey: offer.editorial_section_key ?? null,
    cardSize: offer.editorial_card_size ?? null,
    featured: offer.editorial_featured ?? false,
    featuredPriority: offer.editorial_featured_priority ?? null,
    featuredSlotType: offer.editorial_featured_slot_type ?? null,
    featuredPlacement: offer.editorial_featured_placement ?? null,
    featuredStoreId: offer.editorial_featured_store_id ?? null,
    featuredCategory: offer.editorial_featured_category ?? null,
    featuredSubcategory: offer.editorial_featured_subcategory ?? null,
    featuredSegment: offer.editorial_featured_segment ?? null,
    featuredStartsAt: offer.editorial_featured_starts_at ?? null,
    featuredEndsAt: offer.editorial_featured_ends_at ?? null,
    featuredWindowLabel: offer.editorial_featured_window_label ?? null,
    highlightColor: offer.editorial_highlight_color ?? null,
    whyShown: offer.editorial_matching_explanation ?? null,
    titleSource:
      offer.editorial_source_metadata?.title?.source != null
        ? String(offer.editorial_source_metadata.title.source)
        : null,
    titleConfidence:
      offer.editorial_source_metadata?.title?.confidence != null
        ? Number(offer.editorial_source_metadata.title.confidence)
        : null,
    titleOverride:
      offer.editorial_source_metadata?.title?.source != null &&
      String(offer.editorial_source_metadata.title.source) === "override",
  };
}
