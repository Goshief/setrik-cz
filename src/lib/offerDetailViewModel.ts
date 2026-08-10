import { promoTypeLabelCs, resolveOfferPrice } from "@/domain/offers/priceModel";
import { comparableUnitPriceForPrice } from "@/lib/comparableUnitPrice";
import {
  isDbTrue,
  parseOfferDateYmd,
  type OfferRow,
} from "@/lib/offerDisplay";
import { getOfferPackagingPresentation } from "@/lib/offerPackaging";
import {
  offerImageFallbackUrl,
  resolveOfferImageDecision,
  type OfferImageConfidence,
  type OfferImageSource,
} from "@/lib/offerImageTrust";
import { buildOfferSlug, offerDetailPath } from "@/lib/offerSlug";
import { parsePrice } from "@/lib/parsePrice";
import { shoppingListKeyForOffer } from "@/lib/shoppingListTypes";
import { formatStoreDisplayName } from "@/lib/storeDisplayName";

export type OfferDetailViewModel = {
  identity: {
    offerId: string;
    canonicalSlug: string;
    canonicalPath: string;
    storeId: string;
    storeName: string;
    name: string;
    packaging: string | null;
    brand: string | null;
    category: string | null;
    imageUrl: string | null;
    imageFallbackUrl: string | null;
    imageConfidence: OfferImageConfidence;
    imageSource: OfferImageSource;
  };

  pricing: {
    mainPriceKc: number | null;
    referencePriceKc: number | null;
    savingsKc: number | null;
    savingsPercent: number | null;
    unitPriceKc: number | null;
    unitLabel: string | null;
    loyaltyPriceKc: number | null;
    promoLabel: string | null;
  };

  validity: {
    validFrom: string | null;
    validTo: string | null;
    endsToday: boolean;
    status: "active" | "expired" | "unknown";
  };

  trust: {
    sourceLabel: string | null;
    sourceUrl: string | null;
    updatedAt: string | null;
  };

  shopping: {
    offer: OfferRow;
    listKey: string;
  };

  availability: {
    hasPriceHistory: boolean;
    canCompareSameProduct: boolean;
    hasTrustedSourceUrl: boolean;
  };
};

function textOrNull(value: unknown): string | null {
  const text = String(value ?? "").trim();
  return text === "" ? null : text;
}

function unitLabel(raw: string | null): string | null {
  const value = textOrNull(raw);
  if (!value) return null;
  const match = value.match(/^CZK\s*\/\s*(kg|g|l|ml|ks)$/i);
  return match ? `Kč / ${match[1]!.toLowerCase()}` : null;
}

function trustedSourceLabel(offer: OfferRow): string | null {
  const sourceType = textOrNull(offer.source_type)?.toLowerCase();
  return sourceType === "flyer" ? "Leták" : null;
}

function hasUnsafePriceBlock(price: ReturnType<typeof resolveOfferPrice>) {
  return price.blockedReasons.some(
    (reason) =>
      reason === "price_public_blocked" ||
      reason === "critical_price_anomaly" ||
      reason === "no_valid_price",
  );
}

export function buildOfferDetailViewModel(
  offer: OfferRow,
  status: OfferDetailViewModel["validity"]["status"],
  todayYmd: string,
): OfferDetailViewModel {
  const presentation = getOfferPackagingPresentation(offer);
  const canonicalSlug = buildOfferSlug(offer);
  const shoppingPrice = resolveOfferPrice(offer, "shopping", todayYmd);
  const priceBlocked = hasUnsafePriceBlock(shoppingPrice);
  const mainPriceKc = priceBlocked ? null : shoppingPrice.effectivePrice;
  const referencePriceKc =
    mainPriceKc == null ? null : shoppingPrice.referencePrice;
  const savingsKc =
    mainPriceKc == null ? null : shoppingPrice.savingsAmount;
  const savingsPercent =
    savingsKc != null &&
    referencePriceKc != null &&
    referencePriceKc > 0
      ? Math.round((savingsKc / referencePriceKc) * 100)
      : null;
  const unit = comparableUnitPriceForPrice(offer, mainPriceKc);
  const loyaltyPrice =
    !priceBlocked && isDbTrue(offer.has_loyalty_card_price)
      ? parsePrice(offer.price_with_loyalty_card)
      : null;
  const validFrom = parseOfferDateYmd(offer.valid_from);
  const validTo = parseOfferDateYmd(offer.valid_to);
  const image = resolveOfferImageDecision(offer);
  const sourceLabel = trustedSourceLabel(offer);

  return {
    identity: {
      offerId: String(offer.id),
      canonicalSlug,
      canonicalPath: offerDetailPath(canonicalSlug),
      storeId: textOrNull(offer.store_id) ?? "",
      storeName: formatStoreDisplayName(offer.store_id),
      name: presentation.name,
      packaging: presentation.packaging,
      brand: textOrNull(offer.brand),
      category: textOrNull(offer.category),
      imageUrl: image.displayUrl,
      imageFallbackUrl: offerImageFallbackUrl(image, offer),
      imageConfidence: image.confidence,
      imageSource: image.source,
    },
    pricing: {
      mainPriceKc,
      referencePriceKc,
      savingsKc,
      savingsPercent,
      unitPriceKc: unit.value,
      unitLabel: unitLabel(unit.unitLabel),
      loyaltyPriceKc: loyaltyPrice,
      promoLabel: promoTypeLabelCs(offer.promo_type) ?? null,
    },
    validity: {
      validFrom,
      validTo,
      endsToday: status === "active" && validTo === todayYmd,
      status,
    },
    trust: {
      sourceLabel,
      sourceUrl: null,
      updatedAt: null,
    },
    shopping: {
      offer,
      listKey: shoppingListKeyForOffer(offer),
    },
    availability: {
      // Audit 005G21A: tabulka snapshotů není v runtime projektu nasazena.
      hasPriceHistory: false,
      // Audit 005G21A: veřejný tvar nemá canonical product ID ani EAN.
      canCompareSameProduct: false,
      hasTrustedSourceUrl: false,
    },
  };
}
