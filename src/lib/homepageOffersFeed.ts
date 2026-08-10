import { fetchOffersForHomeRaw } from "@/lib/fetchOffersForHome";
import { isOfferRowActiveForFeed } from "@/lib/offerActiveEligibility";
import type { OfferRow } from "@/lib/offerDisplay";
import type {
  HomepageOffersQuery,
  HomepageSortMode,
} from "@/lib/homepageOffersQuery";
import { HOMEPAGE_MAX_PAGE_SIZE } from "@/lib/homepageOffersQuery";
import {
  getProductTypeImageUrl,
  inferProductTypeImageKey,
  isTrustedProductTypeStorageKey,
} from "@/lib/product-types";
import { applyOfferEditorial } from "@/lib/offerEditorial";
import { buildOfferPresentationModel } from "@/lib/buildOfferPresentationModel";
import { resolveOfferDetailHref } from "@/lib/resolveOfferDetailHref";
import { resolveOfferImageDecision } from "@/lib/offerImageDecision";
import { enrichOffersWithGenerationImageState } from "@/lib/enrichOffersWithGenerationImageState";
import { isFeaturedPlacementOnSurface } from "@/lib/featuredPlacements";
import { getDisplayTitle } from "@/lib/displayTitle";
import { enrichOffersWithShadowImageFallbacks } from "@/lib/shadowImageMatching";
import { resolvePromotionExpiry, type UrgencyState } from "@/lib/promotionExpiry";
import { badgeRankingSupportService } from "@/lib/badgeRankingSupportService";
import { applyRuntimeSelfHealingBatch } from "@/lib/runtimeSelfHealing";
import type { HomepageFeedItemWithSlot } from "@/lib/homepage/sponsored/types";

type AnyOffer = Record<string, unknown>;

export type HomepageOfferView = {
  id: string;
  href: string;
  title: string;
  imageUrl: string | null;
  imageFallbackUrl: string | null;
  store: string;
  storeIdRaw: string | null;
  category: string;
  subcategory: string;
  brand: string;
  brandType: string;
  currentPrice: number | null;
  originalPrice: number | null;
  loyaltyPrice: number | null;
  salePrice: number | null;
  regularPrice: number | null;
  hasCardPrice: boolean;
  priceLabel: string;
  savings: number | null;
  savingsPercent: number | null;
  promoType: string;
  promoBadge: string | null;
  promoBadgeType: string | null;
  promoBadgeConfidence: number | null;
  promoBadgeSource: string | null;
  promoBadgeReasonCodes: string[];
  promoBadgeRankSupport: number;
  validTo: unknown;
  isActiveToday: boolean;
  hasPhoto: boolean;
  hasComparableOriginal: boolean;
  unitPriceValue: number | null;
  unitPriceUnit: string;
  quantity: string;
  unit: string;
  manualRank: number | null;
  featured: boolean;
  highlightColor: string | null;
  urgencyState: UrgencyState;
  urgencyBadgeLabel: string | null;
  urgencyScoreComponent: number;
  expirySourceType: string;
  expiryConfidence: number;
  effectiveValidTo: string | null;
};

export type HomepageOfferEntry = {
  raw: OfferRow;
  view: HomepageOfferView;
  /** BOD 70: explicit homepage slot layer (organic vs sponsored). */
  slotMeta?: HomepageFeedItemWithSlot;
};

export type HomepageOffersFeed = {
  allActiveEntries: HomepageOfferEntry[];
  pagedEntries: HomepageOfferEntry[];
  filteredEntries: HomepageOfferEntry[];
  stores: string[];
  totalActiveCount: number;
  filteredCount: number;
  offset: number;
  priceAnomalyFilteredCount: number;
  photoEligibleCount: number;
  cardEligibleCount: number;
  originalEligibleCount: number;
  page: number;
  limit: number;
  totalPages: number;
};

function toNumber(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) return value;

  if (typeof value === "string") {
    const normalized = value.replace(/\s/g, "").replace(",", ".");
    const parsed = Number(normalized);
    return Number.isFinite(parsed) ? parsed : null;
  }

  return null;
}

function pickFirstString(offer: AnyOffer, keys: string[]): string {
  for (const key of keys) {
    const value = offer[key];
    if (typeof value === "string" && value.trim()) return value.trim();
  }
  return "";
}

function pickFirstText(offer: AnyOffer, keys: string[]): string {
  for (const key of keys) {
    const value = offer[key];
    if (typeof value === "string" && value.trim()) return value.trim();
    if (typeof value === "number" && Number.isFinite(value)) return String(value);
  }
  return "";
}

function normalizeText(value: string): string {
  return value.trim().toLowerCase();
}

function isOfferActiveNow(offer: AnyOffer): boolean {
  return isOfferRowActiveForFeed(offer as Record<string, unknown>);
}

function compareNullableNumbers(
  a: number | null,
  b: number | null,
  asc = true,
): number {
  if (a === null && b === null) return 0;
  if (a === null) return 1;
  if (b === null) return -1;
  return asc ? a - b : b - a;
}

function getOfferImageUrl(offer: AnyOffer): string | null {
  const resolved = resolveOfferImageDecision(offer as OfferRow);
  if (resolved.primaryUrl) return resolved.primaryUrl;

  const directUrl = pickFirstString(offer, [
    "image_url",
    "card_image_url",
    "candidate_image_url",
    "card_image_fallback_url",
    "image",
    "photo",
    "thumbnail_url",
  ]);

  if (directUrl) return directUrl;

  const approvedKey = String(
    (offer as Record<string, unknown>).approved_image_key ?? "",
  ).trim();
  if (approvedKey && approvedKey !== "placeholder") {
    const url = getProductTypeImageUrl(approvedKey);
    if (url) return url;
  }

  const suggestedKey = String(
    (offer as Record<string, unknown>).suggested_image_key ?? "",
  ).trim();
  if (suggestedKey && suggestedKey !== "placeholder") {
    const url = getProductTypeImageUrl(suggestedKey);
    if (url) return url;
  }

  const imageKey = String(
    (offer as Record<string, unknown>).image_key ?? "",
  ).trim();
  if (imageKey && imageKey !== "placeholder") {
    const url = getProductTypeImageUrl(imageKey);
    if (url) return url;
  }

  const candidateKey = String(
    (offer as Record<string, unknown>).candidate_image_key ?? "",
  ).trim();
  if (candidateKey && candidateKey !== "placeholder") {
    const url = getProductTypeImageUrl(candidateKey);
    if (url) return url;
  }

  const inferred = inferProductTypeImageKey(
    getDisplayTitle(offer as OfferRow),
    typeof offer.brand === "string" ? offer.brand : null,
    typeof offer.normalized_name === "string" ? offer.normalized_name : null,
    [
      (offer as Record<string, unknown>).product_family_key,
      (offer as Record<string, unknown>).comparable_group_key,
      (offer as Record<string, unknown>).duplicate_candidate_key,
      (offer as Record<string, unknown>).editorial_matching_key,
    ].filter(Boolean).join(" "),
  );
  if (inferred && isTrustedProductTypeStorageKey(inferred)) {
    const url = getProductTypeImageUrl(inferred);
    if (url) return url;
  }

  return null;
}

export function getHomepageOfferView(offer: OfferRow): HomepageOfferView {
  const presentation = buildOfferPresentationModel(offer);
  const featuredOnHomepage = isFeaturedPlacementOnSurface(
    {
      enabled: Boolean(offer.editorial_featured),
      slotType: offer.editorial_featured_slot_type,
      placement: offer.editorial_featured_placement,
    },
    "homepage",
  );
  const row = offer as AnyOffer;
  const imageDecision = resolveOfferImageDecision(offer);
  const title = presentation.title || getDisplayTitle(offer);
  const urgency = resolvePromotionExpiry(offer);

  const store =
    pickFirstString(row, [
      "store_id",
      "store_name",
      "retailer_name",
      "merchant_name",
      "shop_name",
    ]) || "Neznamy obchod";

  return {
    id: String(offer.id ?? title),
    href: presentation.detailHref || resolveOfferDetailHref(offer),
    title,
    imageUrl:
      presentation.hideImage === true
        ? null
        : presentation.imageUrl ?? imageDecision.primaryUrl,
    imageFallbackUrl:
      presentation.hideImage === true ? null : imageDecision.fallbackUrl ?? null,
    store: presentation.store || store,
    storeIdRaw: offer.store_id != null ? String(offer.store_id) : null,
    category: pickFirstString(row, ["category", "category_canonical"]),
    subcategory: pickFirstString(row, [
      "subcategory",
      "subcategory_canonical",
    ]),
    brand: pickFirstString(row, ["brand", "brand_canonical"]),
    brandType: pickFirstString(row, ["brand_type"]),
    currentPrice: presentation.currentPrice,
    originalPrice: presentation.originalPrice,
    loyaltyPrice: presentation.loyaltyPrice,
    salePrice: presentation.salePrice,
    regularPrice: toNumber(row.price_standard),
    hasCardPrice: presentation.hasCardPrice,
    priceLabel: presentation.priceLabel,
    savings: presentation.savings,
    savingsPercent: presentation.savingsPercent,
    promoType: pickFirstString(row, ["promo_type"]),
    promoBadge: presentation.promoBadge || null,
    promoBadgeType: presentation.promoBadgeType,
    promoBadgeConfidence: presentation.promoBadgeConfidence,
    promoBadgeSource: presentation.promoBadgeSource,
    promoBadgeReasonCodes: presentation.promoBadgeReasonCodes,
    promoBadgeRankSupport: badgeRankingSupportService(
      presentation.promoBadgeType
        ? {
            badgeType: presentation.promoBadgeType as
              | "price_based"
              | "urgency_based"
              | "popularity_based"
              | "personalization_based"
              | "sponsored_based",
            badgeText: presentation.promoBadge,
            badgeConfidence: presentation.promoBadgeConfidence ?? 0,
            badgeSource: (presentation.promoBadgeSource ??
              "runtime_price") as
              | "runtime_price"
              | "runtime_urgency"
              | "runtime_popularity"
              | "runtime_personalization"
              | "runtime_sponsored"
              | "admin_override",
            reasonCodes: presentation.promoBadgeReasonCodes,
          }
        : null,
    ),
    validTo: row.valid_to ?? null,
    isActiveToday: isOfferActiveNow(row),
    hasPhoto: Boolean(
      presentation.hideImage === true
        ? null
        : presentation.imageUrl ??
            imageDecision.primaryUrl ??
            imageDecision.fallbackUrl,
    ),
    hasComparableOriginal: presentation.hasComparableOriginal,
    unitPriceValue: toNumber(row.unit_price_value),
    unitPriceUnit: pickFirstString(row, ["unit_price_unit"]),
    quantity: pickFirstText(row, [
      "pack_qty",
      "pack_unit_qty",
      "multipack_count",
    ]),
    unit: pickFirstString(row, ["pack_unit", "unit_base"]),
    manualRank: presentation.manualRank ?? null,
    featured: featuredOnHomepage,
    highlightColor: urgency.highlight
      ? urgency.state === "expires_today"
        ? "#f97316"
        : "#f59e0b"
      : featuredOnHomepage ? (presentation.highlightColor ?? null) : null,
    urgencyState: urgency.state,
    urgencyBadgeLabel: urgency.badgeLabel,
    urgencyScoreComponent: urgency.scoreComponent,
    expirySourceType: urgency.sourceType,
    expiryConfidence: urgency.confidence,
    effectiveValidTo: urgency.effectiveValidTo,
  };
}

function stableHomepageEntryId(entryA: HomepageOfferEntry, entryB: HomepageOfferEntry): number {
  return String(entryA.view.id).localeCompare(String(entryB.view.id), "cs", {
    numeric: true,
  });
}

export function sortHomepageEntries(
  entries: HomepageOfferEntry[],
  sort: HomepageSortMode,
) {
  const list = [...entries];

  list.sort((entryA, entryB) => {
    const a = entryA.view;
    const b = entryB.view;

    const featuredDiff = Number(b.featured) - Number(a.featured);
    if (featuredDiff !== 0) return featuredDiff;
    if (a.manualRank != null || b.manualRank != null) {
      const manualRankDiff = compareNullableNumbers(a.manualRank, b.manualRank, true);
      if (manualRankDiff !== 0) return manualRankDiff;
    }

    let primary = 0;
    switch (sort) {
      case "name_asc":
        primary = a.title.localeCompare(b.title, "cs");
        break;

      case "price_after_asc":
        primary = compareNullableNumbers(a.currentPrice, b.currentPrice, true);
        break;

      case "price_after_desc":
        primary = compareNullableNumbers(a.currentPrice, b.currentPrice, false);
        break;

      case "valid_to_asc": {
        const aTime = a.validTo
          ? new Date(String(a.validTo)).getTime()
          : Number.MAX_SAFE_INTEGER;
        const bTime = b.validTo
          ? new Date(String(b.validTo)).getTime()
          : Number.MAX_SAFE_INTEGER;
        primary = aTime - bTime;
        break;
      }

      case "store_asc":
        primary = a.store.localeCompare(b.store, "cs");
        break;

      case "newest":
        primary = String(b.id).localeCompare(String(a.id), "cs", {
          numeric: true,
        });
        break;

      case "savings_desc":
      default: {
        const diff = compareNullableNumbers(a.savings, b.savings, false);
        primary = diff !== 0 ? diff : compareNullableNumbers(a.currentPrice, b.currentPrice, true);
        break;
      }
    }

    if (primary !== 0) return primary;
    return stableHomepageEntryId(entryA, entryB);
  });

  return list;
}

const loadHomepageOffersFeedUncached = async (
  queryJson: string,
): Promise<HomepageOffersFeed> => {
    const query = JSON.parse(queryJson) as HomepageOffersQuery;
    const offersRaw = await fetchOffersForHomeRaw();

    const generationEnriched = await enrichOffersWithGenerationImageState(
      Array.isArray(offersRaw) ? offersRaw : [],
    );
    const loadedOffers = applyRuntimeSelfHealingBatch(enrichOffersWithShadowImageFallbacks(
      await applyOfferEditorial(generationEnriched),
    ));

    const allEntries = loadedOffers
      .map((raw) => ({ raw, view: getHomepageOfferView(raw) }))
      .filter((entry) => entry.view.href !== "#");

    const allActiveEntries = allEntries.filter((entry) => entry.view.isActiveToday);

    const photoEligibleCount = allActiveEntries.filter(
      (entry) => entry.view.hasPhoto,
    ).length;
    const cardEligibleCount = allActiveEntries.filter(
      (entry) => entry.view.hasCardPrice,
    ).length;
    const originalEligibleCount = allActiveEntries.filter(
      (entry) => entry.view.hasComparableOriginal,
    ).length;

    const filteredEntries = allActiveEntries.filter((entry) => {
      const offer = entry.view;

      if (
        query.store &&
        offer.store !== query.store &&
        offer.storeIdRaw !== query.store
      ) {
        return false;
      }
      if (query.cardOnly && !offer.hasCardPrice) return false;
      if (query.photoOnly && !offer.hasPhoto) return false;
      if (query.withOriginalOnly && !offer.hasComparableOriginal) return false;

      if (query.q) {
        const q = normalizeText(query.q);
        const haystack = normalizeText(
          [
            offer.title,
            offer.store,
            offer.brand,
            offer.category,
            offer.subcategory,
            offer.promoType,
            offer.brandType,
            ...(entry.raw.search_keywords ?? []),
            ...(entry.raw.editorial_keywords ?? []),
          ]
            .filter(Boolean)
            .join(" "),
        );

        if (!haystack.includes(q)) return false;
      }

      return true;
    });

    const stores = [
      ...new Set(allActiveEntries.map((entry) => entry.view.store).filter(Boolean)),
    ].sort((a, b) => a.localeCompare(b, "cs"));

    const page = Math.max(1, query.page);
    const limit = Math.min(HOMEPAGE_MAX_PAGE_SIZE, Math.max(1, query.limit));
    const totalPages = Math.max(1, Math.ceil(filteredEntries.length / limit));
    const start = (Math.min(page, totalPages) - 1) * limit;
    const pagedEntries = sortHomepageEntries(filteredEntries, query.sort).slice(
      start,
      start + limit,
    );

    return {
      allActiveEntries,
      filteredEntries: sortHomepageEntries(filteredEntries, query.sort),
      pagedEntries,
      stores,
      totalActiveCount: allActiveEntries.length,
      filteredCount: filteredEntries.length,
      offset: start,
      priceAnomalyFilteredCount: 0,
      photoEligibleCount,
      cardEligibleCount,
      originalEligibleCount,
      page: Math.min(page, totalPages),
      limit,
      totalPages,
    };
  };

export async function loadHomepageOffersFeed(
  query: HomepageOffersQuery,
): Promise<HomepageOffersFeed> {
  // No process-level memoization: featured campaign expiry must reflect immediately.
  return loadHomepageOffersFeedUncached(JSON.stringify(query));
}
