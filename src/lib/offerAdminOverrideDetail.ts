import { OFFERS_VISIBLE_COLUMN_LIST } from "@/lib/fetchOffersVisible";
import { applyOfferEditorial } from "@/lib/offerEditorial";
import {
  applyOfferAdminOverride,
  loadOfferAdminOverride,
  type OfferAdminOverride,
} from "@/lib/offerAdminOverrides";
import { applyOfferImageOverrides, inferOfferProductTypeKey } from "@/lib/offerImageOverrides";
import { buildOfferPresentationModel } from "@/lib/buildOfferPresentationModel";
import { resolveDisplayPriceModel } from "@/domain/offers/priceModel";
import { getSupabaseAdmin } from "@/lib/supabaseAdmin";
import type { OfferRow } from "@/lib/offerDisplay";

export type OfferAdminOverrideDetail = {
  offerId: string;
  entityKey: string | null;
  /** Klíč pro scope product_type v `offer_image_overrides`. */
  productTypeKey?: string | null;
  title: string;
  storeLabel: string;
  store: string;
  price: number | null;
  originalPrice: number | null;
  loyaltyPrice: number | null;
  imageUrl: string | null;
  hideImage: boolean;
  altText: string | null;
  badge: string;
  cardHint: string | null;
  featured: boolean;
  manualRank: number | null;
  sectionKey: string | null;
  cardSize: string | null;
  featuredPriority: number | null;
  featuredSlotType: string | null;
  featuredPlacement: string | null;
  featuredStoreId: string | null;
  featuredCategory: string | null;
  featuredSubcategory: string | null;
  featuredSegment: string | null;
  featuredStartsAt: string | null;
  featuredEndsAt: string | null;
  highlightColor: string | null;
  sponsored: boolean;
  sponsoredPriority: number | null;
  sponsoredPlacement: string | null;
  sponsoredStoreId: string | null;
  sponsoredStartsAt: string | null;
  sponsoredEndsAt: string | null;
  category: string | null;
  subcategory: string | null;
  hasLoyaltyCardPrice: boolean;
  unitPriceValue: number | null;
  unitPriceUnit: string | null;
  packQuantity: number | null;
  packUnit: string | null;
  packUnitQuantity: number | null;
  validFrom: string | null;
  validTo: string | null;
  seoTitle: string | null;
  seoDescription: string | null;
  seoKeywords: string[];
  searchKeywords: string[];
  matchingKeyOverride: string | null;
  matchingExplanation: string | null;
  pricePrimaryLabel: string | null;
  priceWithCardLabel: string | null;
  priceAfterSaleLabel: string | null;
  priceWithoutCardLabel: string | null;
  imagePlaceholderLabel: string | null;
  validUntilShortTemplate: string | null;
  validityUntilTemplate: string | null;
  validityFromTemplate: string | null;
  validityRangeTemplate: string | null;
  visible: boolean;
  override: OfferAdminOverride | null;
  adminPayload: Record<string, unknown>;
};

export async function loadOfferAdminOverrideDetail(
  offerId: string,
): Promise<OfferAdminOverrideDetail | null> {
  const { data, error } = await getSupabaseAdmin()
    .from("offers_visible")
    .select(OFFERS_VISIBLE_COLUMN_LIST.join(", "))
    .eq("id", offerId)
    .limit(1)
    .maybeSingle();

  if (error) {
    throw new Error(`offer lookup failed (${offerId}): ${error.message}`);
  }
  if (!data) return null;

  const [editorialOffer] = await applyOfferEditorial([data as unknown as OfferRow], {
    includeUnpublished: true,
  });
  if (!editorialOffer) return null;

  const override = await loadOfferAdminOverride(offerId);
  const afterAdmin = applyOfferAdminOverride(editorialOffer, override);
  const [offer] = await applyOfferImageOverrides([afterAdmin]);
  const model = buildOfferPresentationModel(offer);
  let adminPayload: Record<string, unknown> = {};
  if (model.entityKey) {
    const payloadResult = await getSupabaseAdmin()
      .from("product_editorial_overrides")
      .select("admin_override_payload")
      .eq("entity_key", model.entityKey)
      .maybeSingle();
    if (!payloadResult.error && payloadResult.data?.admin_override_payload) {
      adminPayload = payloadResult.data.admin_override_payload as Record<string, unknown>;
    }
  }

  const displayPrice = resolveDisplayPriceModel(offer);
  const adminPrice =
    model.currentPrice ?? displayPrice.effectivePrice ?? null;
  const adminOriginal =
    model.originalPrice ?? displayPrice.priceBefore ?? null;
  const adminLoyalty =
    model.loyaltyPrice ?? displayPrice.priceWithCard ?? null;

  return {
    offerId,
    entityKey: model.entityKey ?? `offer:${offerId}`,
    productTypeKey: inferOfferProductTypeKey(offer),
    title: model.title,
    storeLabel: model.store,
    store: model.store,
    price: adminPrice,
    originalPrice: adminOriginal,
    loyaltyPrice: adminLoyalty,
    imageUrl: model.imageUrl,
    hideImage: Boolean(model.hideImage),
    altText: model.altText ?? null,
    badge: model.promoBadge,
    cardHint: model.cardHint ?? null,
    featured: Boolean(model.featured),
    manualRank: model.manualRank ?? null,
    sectionKey: model.sectionKey ?? null,
    cardSize: model.cardSize ?? null,
    featuredPriority: model.featuredPriority ?? null,
    featuredSlotType: model.featuredSlotType ?? null,
    featuredPlacement: model.featuredPlacement ?? null,
    featuredStoreId: model.featuredStoreId ?? null,
    featuredCategory: model.featuredCategory ?? null,
    featuredSubcategory: model.featuredSubcategory ?? null,
    featuredSegment: model.featuredSegment ?? null,
    featuredStartsAt: model.featuredStartsAt ?? null,
    featuredEndsAt: model.featuredEndsAt ?? null,
    highlightColor: model.highlightColor ?? null,
    sponsored: Boolean(offer.editorial_sponsored),
    sponsoredPriority: offer.editorial_sponsored_priority ?? null,
    sponsoredPlacement: offer.editorial_sponsored_placement ?? null,
    sponsoredStoreId: offer.editorial_sponsored_store_id ?? null,
    sponsoredStartsAt: offer.editorial_sponsored_starts_at ?? null,
    sponsoredEndsAt: offer.editorial_sponsored_ends_at ?? null,
    category: offer.category ?? null,
    subcategory: offer.subcategory ?? null,
    hasLoyaltyCardPrice: Boolean(model.hasCardPrice),
    unitPriceValue: model.unitPriceValue,
    unitPriceUnit: model.unitPriceUnit,
    packQuantity: model.packQuantity ?? null,
    packUnit: model.packUnit ?? null,
    packUnitQuantity: model.packUnitQuantity ?? null,
    validFrom: model.validFromRaw ?? null,
    validTo: model.validToRaw ?? null,
    seoTitle: model.seoTitle,
    seoDescription: model.seoDescription,
    seoKeywords: offer.seo_keywords ?? [],
    searchKeywords: offer.search_keywords ?? [],
    matchingKeyOverride: offer.editorial_matching_key ?? null,
    matchingExplanation: offer.editorial_matching_explanation ?? null,
    pricePrimaryLabel: offer.editorial_price_primary_label ?? null,
    priceWithCardLabel: offer.editorial_price_with_card_label ?? null,
    priceAfterSaleLabel: offer.editorial_price_after_sale_label ?? null,
    priceWithoutCardLabel: offer.editorial_price_without_card_label ?? null,
    imagePlaceholderLabel: offer.editorial_image_placeholder_label ?? null,
    validUntilShortTemplate: offer.editorial_valid_until_short_template ?? null,
    validityUntilTemplate: offer.editorial_validity_until_template ?? null,
    validityFromTemplate: offer.editorial_validity_from_template ?? null,
    validityRangeTemplate: offer.editorial_validity_range_template ?? null,
    visible: !Boolean(offer.editorial_hide_card),
    override,
    adminPayload,
  };
}
