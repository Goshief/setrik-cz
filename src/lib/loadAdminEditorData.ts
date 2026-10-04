import { fetchAllOffersForHome } from "@/lib/fetchOffersVisible";
import { applyOfferEditorial } from "@/lib/offerEditorial";
import { applyOfferAdminOverrides } from "@/lib/offerAdminOverrides";
import { applyOfferImageOverrides } from "@/lib/offerImageOverrides";
import { buildOfferPresentationModel, type OfferPresentationModel } from "@/lib/buildOfferPresentationModel";
import { resolveDisplayPriceModel } from "@/domain/offers/priceModel";
import { isInternalTestName } from "@/lib/offerInternalTestFilter";
import { loadHomepagePageData } from "@/lib/loadHomepagePageData";
import type { OfferRow } from "@/lib/offerDisplay";
import { resolveOfferImageDecision as resolveOfferImageTrustDecision } from "@/lib/offerImageTrust";
import { resolveContentValue } from "@/lib/content";
import {
  CMS_HOMEPAGE_OFFER_ORDER_KEY,
  CMS_HOMEPAGE_OFFER_ORDER_LIMIT,
  parseHomepageOfferOrder,
} from "@/lib/cmsHomepageOfferOrder";
import { finiteCatalogNumber } from "@/lib/offerQualityCheck";

export type AdminEditorOfferItem = {
  offerId: string;
  entityKey: string | null;
  title: string;
  store: string;
  price: number | null;
  imageUrl: string | null;
  badge: string;
  source: string;
  visible: boolean;
  featured: boolean;
  hasCardPrice: boolean;
  category: string | null;
  subcategory: string | null;
  isTestData: boolean;
  packQuantity: number | null;
  packUnit: string | null;
  validTo: string | null;
  unitPrice: number | null;
  loyaltyPrice: number | null;
  standardPrice: number | null;
};

function mapModel(
  model: OfferPresentationModel,
  offer: OfferRow,
  category: string | null,
  subcategory: string | null,
  hiddenByOverride: boolean,
): AdminEditorOfferItem {
  const text = [model.title, model.store, category, subcategory].filter(Boolean).join(" ");
  // Admin musí vidět efektivní cenu i když je veřejně blokovaná (anomaly).
  const adminPrice =
    model.currentPrice ??
    resolveDisplayPriceModel(offer).effectivePrice ??
    null;
  const imageTrust = resolveOfferImageTrustDecision(offer);
  return {
    offerId: model.id,
    entityKey: model.entityKey ?? `offer:${model.id}`,
    title: model.title,
    store: model.store,
    price: adminPrice,
    imageUrl: model.hideImage ? null : model.imageUrl ?? imageTrust.candidateUrl,
    badge: model.promoBadge,
    source: model.titleSource ?? "offers_visible",
    visible: !hiddenByOverride,
    featured: Boolean(model.featured),
    hasCardPrice: model.hasCardPrice,
    category,
    subcategory,
    isTestData: isInternalTestName(text),
    packQuantity: finiteCatalogNumber(offer.pack_qty) ?? finiteCatalogNumber(offer.multipack_count),
    packUnit: offer.pack_unit?.trim() || offer.unit_base?.trim() || null,
    validTo: typeof offer.valid_to === "string" ? offer.valid_to.slice(0, 10) : null,
    unitPrice: finiteCatalogNumber(offer.unit_price_value),
    loyaltyPrice: finiteCatalogNumber(offer.price_with_loyalty_card),
    standardPrice: finiteCatalogNumber(offer.price_standard),
  };
}

export async function loadAdminEditorData() {
  /** Celý aktivní katalog pro admin (bez limitu 120 — dávky jako ve feedu). */
  const rawOffers = await fetchAllOffersForHome("", "", "", "date_desc", "", {});

  /** Admin musí vidět i draft / pending_review editorial payloady. */
  const editorial = await applyOfferEditorial(rawOffers, { includeUnpublished: true });
  const overridden = await applyOfferAdminOverrides(editorial);
  const imageOverridden = await applyOfferImageOverrides(overridden);
  const models = imageOverridden.map((offer) => buildOfferPresentationModel(offer));
  const items = models.map((model, index) => {
    const offer = imageOverridden[index]!;
    return mapModel(
      model,
      offer,
      offer.category ?? null,
      offer.subcategory ?? null,
      Boolean(offer.editorial_hide_card),
    );
  });

  const homepageData = await loadHomepagePageData({
    q: "",
    store: "",
    sort: "relevance_desc",
    cardOnly: false,
    photoOnly: false,
    withOriginalOnly: false,
    testMode: false,
    testRunId: "",
    page: 1,
    limit: 12,
  }).catch((error) => {
    console.warn("[loadAdminEditorData] homepage preview unavailable:", error);
    return null;
  });

  const homepageOrderEntry = await resolveContentValue(
    CMS_HOMEPAGE_OFFER_ORDER_KEY,
    { preview: true },
  );
  const configuredOrder = parseHomepageOfferOrder(homepageOrderEntry.value);

  const realItems = items.filter((item) => !item.isTestData);
  const debugItems = items.filter((item) => item.isTestData);
  const homepageOfferIds = new Set(
    homepageData?.pagedEntries.map((entry) => String(entry.raw.id)) ?? [],
  );
  const itemById = new Map(realItems.map((item) => [item.offerId, item]));
  const configuredItems = configuredOrder.offerIds
    .map((offerId) => itemById.get(offerId))
    .filter((item): item is AdminEditorOfferItem => item != null);
  const configuredIds = new Set(configuredItems.map((item) => item.offerId));
  const rankedHomepageItems = items.filter(
    (item) => homepageOfferIds.has(item.offerId) && !configuredIds.has(item.offerId),
  );
  const homepageItems = [...configuredItems, ...rankedHomepageItems]
    .slice(0, CMS_HOMEPAGE_OFFER_ORDER_LIMIT);
  if (homepageItems.length === 0) homepageItems.push(...realItems.slice(0, CMS_HOMEPAGE_OFFER_ORDER_LIMIT));
  const missingImageItems = realItems.filter((item) => !item.imageUrl);
  const featuredItems = realItems.filter((item) => item.featured);
  const hiddenItems = realItems.filter((item) => !item.visible);

  return {
    homepageItems,
    realItems,
    debugItems,
    missingImageItems,
    featuredItems,
    hiddenItems,
    homepagePreviewCount: homepageItems.length,
    publicHomepageCount: homepageData?.pagedEntries.length ?? homepageItems.length,
    homepageOrderUpdatedAt: homepageOrderEntry.updatedAt,
    homepageOrderHasDraft: homepageOrderEntry.hasDraft,
  };
}

export type AdminEditorData = Awaited<ReturnType<typeof loadAdminEditorData>>;
