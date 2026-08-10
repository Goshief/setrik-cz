import type { OfferRow } from "@/lib/offerDisplay";
import { mapRawCategoryToCanonical, type CanonicalCategory } from "@/domain/offers/categoryTaxonomy";
import {
  czechStorageBaseFromKey,
  getProductTypeImageUrl,
  inferProductTypeImageKey,
  isTrustedProductTypeStorageKey,
} from "@/lib/product-types";
import { SHADOW_IMAGE_CONFIDENCE_THRESHOLD } from "@/lib/shadowImageMatching";

export const AI_IMAGE_CONFIDENCE_THRESHOLD = 0.85;

export type OfferImageDecisionSource =
  | "editorial_override"
  | "approved_key"
  | "image_key"
  | "suggested_key"
  | "shadow_fallback"
  | "ai_candidate_key"
  | "name_fallback"
  | "category_placeholder"
  | "none";

export type OfferImageDecision = {
  primaryUrl: string | null;
  fallbackUrl: string | null;
  source: OfferImageDecisionSource;
  placeholderKey: string | null;
  isAiMatched: boolean;
  aiConfidence: number | null;
  audit: {
    candidateAccepted: boolean;
    candidateRejectedReason: string | null;
    trustedStorageKey: string | null;
    imageSourceType: "primary" | "shadow" | "placeholder" | "none";
    donorProductId: string | null;
    donorAssetId: string | null;
    matchingRule: string | null;
    matchConfidence: number | null;
    imageSource: "exact" | "approved" | "inferred" | "category_placeholder" | "missing";
    imageMatchConfidence: number | null;
  };
};

const imageDecisionCache = new WeakMap<OfferRow, OfferImageDecision>();

function nonEmptyString(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed === "" ? null : trimmed;
}

function parseConfidence(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string") {
    const normalized = value.trim().replace(",", ".");
    if (!normalized) return null;
    const parsed = Number(normalized);
    return Number.isFinite(parsed) ? parsed : null;
  }
  return null;
}

function isPublicImageUrl(value: string | null): boolean {
  if (!value) return false;
  return /^https?:\/\//i.test(value);
}

function isPlaceholderImageUrl(value: string | null): boolean {
  if (!value) return false;
  return /(^https?:\/\/)?placehold\.co\//i.test(value) || /[?&]text=placeholder\b/i.test(value);
}

function placeholderKeyFromCanonicalCategory(category: CanonicalCategory): string | null {
  switch (category) {
    case "mliecne":
      return "syr";
    case "maso_ryby":
      return "kureci_maso";
    case "pecivo":
      return null;
    case "ovoce_zelenina":
      return "brambory";
    case "napoje":
      return "kofola";
    case "trvanlive":
      return "cokolada";
    case "mrazene":
      return null;
    case "drogerie":
      return null;
    case "ostatni":
    default:
      return null;
  }
}

function categoryPlaceholderKey(offer: OfferRow): string | null {
  void offer;
  return null;

  const text = [
    nonEmptyString(offer.subcategory),
    nonEmptyString(offer.category),
    nonEmptyString(offer.normalized_name),
    nonEmptyString(offer.extracted_name),
  ]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();

  if (/mouka/.test(text) && /chleb|peciv|rohlik|housk/.test(text)) return null;
  if (/jogurt/.test(text) && /syr|eidam|gouda|niva/.test(text)) return null;
  if (/miner|mineral|voda/.test(text) && /peciv|chleb|rohlik|housk/.test(text)) return null;
  if (/jogurt/.test(text)) return null;
  if (/mouka/.test(text)) return null;
  if (/miner|mineral|voda/.test(text)) return null;
  if (/mleko|ml[eé]ko/.test(text)) return "mleko";
  if (/maslo/.test(text)) return "maslo";
  if (/mlec|mlecn|smetan|jogurt|tvaroh|syr/.test(text)) return "syr";
  if (/mandar|citrus/.test(text)) return "mandarinka";
  if (/hrozn|ovoce/.test(text)) return "hrozny";
  if (/brambor|zelenin/.test(text)) return "brambory";
  if (/kure|maso|drubez|ryb/.test(text)) return "kureci_maso";
  if (/pivo/.test(text)) return "pivo";
  if (/rum|vodka|whisky|vino|alkohol/.test(text)) return "alkohol_lahev";
  if (/kofola|cola|voda|napoj|dzus|miner/.test(text)) return "kofola";
  if (/cokol|susen|trvanliv|sladk/.test(text)) return "cokolada";

  return placeholderKeyFromCanonicalCategory(mapRawCategoryToCanonical(offer.category));
}

function trustedUrlFromKey(raw: string | null | undefined): { key: string; url: string } | null {
  const key = nonEmptyString(raw);
  if (!key || !isTrustedProductTypeStorageKey(key)) return null;
  const url = getProductTypeImageUrl(key);
  return url ? { key: czechStorageBaseFromKey(key), url } : null;
}

function trustedUrlFromOfferText(offer: OfferRow, fields: Array<unknown>): { key: string; url: string } | null {
  for (const field of fields) {
    const inferred = inferProductTypeImageKey(null, null, String(field ?? ""), null);
    const trusted = trustedUrlFromKey(inferred);
    if (trusted) return trusted;
  }

  const inferred = inferProductTypeImageKey(
    offer.extracted_name,
    offer.brand,
    offer.normalized_name,
    [
      offer.product_family_key,
      offer.comparable_group_key,
      offer.duplicate_candidate_key,
      offer.editorial_matching_key,
      offer.subcategory,
      offer.category,
    ].filter(Boolean).join(" "),
  );
  return trustedUrlFromKey(inferred);
}

export function resolveOfferImageDecision(offer: OfferRow): OfferImageDecision {
  const cached = imageDecisionCache.get(offer);
  if (cached) return cached;

  const decision = resolveOfferImageDecisionUncached(offer);
  imageDecisionCache.set(offer, decision);
  return decision;
}

function resolveOfferImageDecisionUncached(offer: OfferRow): OfferImageDecision {
  if (offer.editorial_hide_image === true) {
    return {
      primaryUrl: null,
      fallbackUrl: null,
      source: "none",
      placeholderKey: null,
      isAiMatched: false,
      aiConfidence: null,
      audit: {
        candidateAccepted: false,
        candidateRejectedReason: "hide_image_true",
        trustedStorageKey: null,
        imageSourceType: "none",
        donorProductId: null,
        donorAssetId: null,
        matchingRule: null,
        matchConfidence: null,
        imageSource: "missing",
        imageMatchConfidence: null,
      },
    };
  }

  const editorial = trustedUrlFromKey(nonEmptyString(offer.editorial_image_url));
  if (editorial && !isPlaceholderImageUrl(nonEmptyString(offer.editorial_image_url))) {
    const fallbackKey = categoryPlaceholderKey(offer);
    return {
      primaryUrl: editorial.url,
      fallbackUrl: fallbackKey ? getProductTypeImageUrl(fallbackKey) : null,
      source: "editorial_override",
      placeholderKey: fallbackKey,
      isAiMatched: false,
      aiConfidence: null,
      audit: {
        candidateAccepted: false,
        candidateRejectedReason: null,
        trustedStorageKey: editorial.key,
        imageSourceType: "primary",
        donorProductId: null,
        donorAssetId: null,
        matchingRule: null,
        matchConfidence: null,
        imageSource: "exact",
        imageMatchConfidence: 1,
      },
    };
  }

  const approved = trustedUrlFromKey(offer.approved_image_key);
  if (approved) {
    const fallbackKey = categoryPlaceholderKey(offer);
    return {
      primaryUrl: approved.url,
      fallbackUrl: fallbackKey ? getProductTypeImageUrl(fallbackKey) : null,
      source: "approved_key",
      placeholderKey: fallbackKey,
      isAiMatched: false,
      aiConfidence: null,
      audit: {
        candidateAccepted: false,
        candidateRejectedReason: null,
        trustedStorageKey: approved.key,
        imageSourceType: "primary",
        donorProductId: null,
        donorAssetId: null,
        matchingRule: null,
        matchConfidence: null,
        imageSource: "approved",
        imageMatchConfidence: 1,
      },
    };
  }

  const imageKey = trustedUrlFromKey(offer.image_key);
  if (imageKey) {
    const fallbackKey = categoryPlaceholderKey(offer);
    return {
      primaryUrl: imageKey.url,
      fallbackUrl: fallbackKey ? getProductTypeImageUrl(fallbackKey) : null,
      source: "image_key",
      placeholderKey: fallbackKey,
      isAiMatched: false,
      aiConfidence: null,
      audit: {
        candidateAccepted: false,
        candidateRejectedReason: null,
        trustedStorageKey: imageKey.key,
        imageSourceType: "primary",
        donorProductId: null,
        donorAssetId: null,
        matchingRule: null,
        matchConfidence: null,
        imageSource: "exact",
        imageMatchConfidence: 1,
      },
    };
  }

  const productTypeImage = trustedUrlFromKey(
    (offer as unknown as { product_type_image_name?: string | null; product_types_image_name?: string | null; image_name?: string | null })
      .product_type_image_name ??
      (offer as unknown as { product_types_image_name?: string | null }).product_types_image_name ??
      (offer as unknown as { image_name?: string | null }).image_name,
  );
  if (productTypeImage) {
    const fallbackKey = categoryPlaceholderKey(offer);
    return {
      primaryUrl: productTypeImage.url,
      fallbackUrl: fallbackKey ? getProductTypeImageUrl(fallbackKey) : null,
      source: "image_key",
      placeholderKey: fallbackKey,
      isAiMatched: false,
      aiConfidence: null,
      audit: {
        candidateAccepted: false,
        candidateRejectedReason: null,
        trustedStorageKey: productTypeImage.key,
        imageSourceType: "primary",
        donorProductId: null,
        donorAssetId: null,
        matchingRule: null,
        matchConfidence: null,
        imageSource: "exact",
        imageMatchConfidence: 1,
      },
    };
  }

  const suggested = trustedUrlFromKey(offer.suggested_image_key);
  if (suggested) {
    const fallbackKey = categoryPlaceholderKey(offer);
    return {
      primaryUrl: suggested.url,
      fallbackUrl: fallbackKey ? getProductTypeImageUrl(fallbackKey) : null,
      source: "suggested_key",
      placeholderKey: fallbackKey,
      isAiMatched: false,
      aiConfidence: null,
      audit: {
        candidateAccepted: false,
        candidateRejectedReason: null,
        trustedStorageKey: suggested.key,
        imageSourceType: "primary",
        donorProductId: null,
        donorAssetId: null,
        matchingRule: null,
        matchConfidence: null,
        imageSource: "inferred",
        imageMatchConfidence: 0.92,
      },
    };
  }

  const shadow = trustedUrlFromKey(offer.shadow_donor_asset_id);
  const shadowConfidence = parseConfidence(offer.shadow_match_confidence);
  const shadowRule = nonEmptyString(offer.shadow_match_rule);
  const shadowDonorId =
    offer.shadow_donor_product_id != null ? String(offer.shadow_donor_product_id).trim() : null;
  const shadowDisabled =
    offer.image_shadow_disabled === true ||
    String(offer.image_shadow_disabled ?? "").toLowerCase() === "true" ||
    String(offer.image_shadow_disabled ?? "").toLowerCase() === "t";
  if (
    shadow &&
    shadowDonorId &&
    shadowRule &&
    (shadowRule === "exact_family_key" || shadowRule === "strong_normalized_name") &&
    !shadowDisabled &&
    shadowConfidence != null &&
    shadowConfidence >= SHADOW_IMAGE_CONFIDENCE_THRESHOLD
  ) {
    const fallbackKey = categoryPlaceholderKey(offer);
    return {
      primaryUrl: shadow.url,
      fallbackUrl: fallbackKey ? getProductTypeImageUrl(fallbackKey) : null,
      source: "shadow_fallback",
      placeholderKey: fallbackKey,
      isAiMatched: false,
      aiConfidence: null,
      audit: {
        candidateAccepted: false,
        candidateRejectedReason: null,
        trustedStorageKey: shadow.key,
        imageSourceType: "shadow",
        donorProductId: shadowDonorId,
        donorAssetId: shadow.key,
        matchingRule: shadowRule,
        matchConfidence: shadowConfidence,
        imageSource: "inferred",
        imageMatchConfidence: shadowConfidence,
      },
    };
  }

  const candidate = trustedUrlFromKey(offer.candidate_image_key);
  const confidence = parseConfidence(offer.candidate_image_confidence);
  const imageStatus = nonEmptyString(offer.image_status)?.toLowerCase() ?? null;
  if (candidate) {
    const accepted =
      confidence != null &&
      confidence >= AI_IMAGE_CONFIDENCE_THRESHOLD &&
      imageStatus !== "rejected";
    if (accepted) {
      const fallbackKey = categoryPlaceholderKey(offer);
      return {
        primaryUrl: candidate.url,
        fallbackUrl: fallbackKey ? getProductTypeImageUrl(fallbackKey) : null,
        source: "ai_candidate_key",
        placeholderKey: fallbackKey,
        isAiMatched: true,
        aiConfidence: confidence,
        audit: {
          candidateAccepted: true,
          candidateRejectedReason: null,
          trustedStorageKey: candidate.key,
          imageSourceType: "primary",
          donorProductId: null,
          donorAssetId: null,
          matchingRule: null,
          matchConfidence: null,
          imageSource: "inferred",
          imageMatchConfidence: confidence,
        },
      };
    }
  }

  const inferred = trustedUrlFromOfferText(offer, [
    offer.product_family_key,
    offer.normalized_name,
    offer.extracted_name,
    offer.subcategory,
    offer.category,
  ]);
  const placeholderKey = categoryPlaceholderKey(offer);
  const placeholderUrl = placeholderKey ? getProductTypeImageUrl(placeholderKey) : null;

  if (inferred) {
    return {
      primaryUrl: inferred.url,
      fallbackUrl: placeholderUrl && placeholderUrl !== inferred.url ? placeholderUrl : null,
      source: "name_fallback",
      placeholderKey,
      isAiMatched: false,
      aiConfidence: confidence,
      audit: {
        candidateAccepted: false,
        candidateRejectedReason:
          candidate != null ? "candidate_below_confidence_threshold" : null,
        trustedStorageKey: inferred.key,
        imageSourceType: "placeholder",
        donorProductId: null,
        donorAssetId: null,
        matchingRule: null,
        matchConfidence: null,
        imageSource: "inferred",
        imageMatchConfidence: 0.86,
      },
    };
  }

  if (placeholderUrl) {
    return {
      primaryUrl: placeholderUrl,
      fallbackUrl: null,
      source: "category_placeholder",
      placeholderKey,
      isAiMatched: false,
      aiConfidence: confidence,
      audit: {
        candidateAccepted: false,
        candidateRejectedReason:
          candidate != null ? "candidate_below_confidence_threshold" : null,
        trustedStorageKey: placeholderKey,
        imageSourceType: "placeholder",
        donorProductId: null,
        donorAssetId: null,
        matchingRule: null,
        matchConfidence: null,
        imageSource: "category_placeholder",
        imageMatchConfidence: 0.6,
      },
    };
  }

  return {
    primaryUrl: null,
    fallbackUrl: null,
    source: "none",
    placeholderKey: null,
    isAiMatched: false,
    aiConfidence: confidence,
    audit: {
      candidateAccepted: false,
      candidateRejectedReason:
        candidate != null ? "candidate_below_confidence_threshold" : null,
      trustedStorageKey: null,
      imageSourceType: "none",
      donorProductId: null,
      donorAssetId: null,
      matchingRule: null,
      matchConfidence: null,
      imageSource: "missing",
      imageMatchConfidence: null,
    },
  };
}
