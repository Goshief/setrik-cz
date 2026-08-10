import type { OfferRow } from "@/lib/offerDisplay";
import {
  czechStorageBaseFromKey,
  getProductTypeImageUrl,
  isTrustedProductTypeStorageKey,
} from "@/lib/product-types";

export const SHADOW_IMAGE_MATCHER_VERSION = "bod43-shadow-image-matcher-v1";
export const SHADOW_IMAGE_CONFIDENCE_THRESHOLD = 0.86;

export type ShadowImageMatchRule =
  | "exact_family_key"
  | "strong_normalized_name"
  | "brand_subcategory_pack"
  | "canonical_cluster";

export type DisplayImageSourceType = "primary" | "shadow" | "placeholder" | "none";

export type ShadowImageAssignment = {
  imageSourceType: "shadow";
  imageUrl: string;
  donorProductId: string;
  donorAssetId: string;
  matchingRule: ShadowImageMatchRule;
  matchConfidence: number;
  assignedAt: string;
  assignedByVersion: string;
};

type CandidateScore = ShadowImageAssignment & {
  sort: number;
};

function text(value: unknown): string {
  return String(value ?? "").trim();
}

function norm(value: unknown): string {
  return text(value)
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9%]+/g, " ")
    .trim()
    .replace(/\s+/g, " ");
}

function numberValue(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string" && value.trim()) {
    const parsed = Number(value.trim().replace(",", "."));
    return Number.isFinite(parsed) ? parsed : null;
  }
  return null;
}

function boolValue(value: unknown): boolean {
  if (value === true) return true;
  if (typeof value === "string") return ["true", "t", "1", "yes"].includes(value.toLowerCase());
  return false;
}

export function hasValidPrimaryImage(offer: OfferRow): boolean {
  if (offer.editorial_hide_image === true) return false;
  if (text(offer.editorial_image_url).match(/^https?:\/\//i)) return true;
  return Boolean(primaryImageAssetId(offer));
}

function primaryImageAssetId(offer: OfferRow): string | null {
  for (const raw of [offer.approved_image_key, offer.image_key, offer.primary_image_asset_id]) {
    const key = text(raw);
    if (key && isTrustedProductTypeStorageKey(key)) return czechStorageBaseFromKey(key);
  }
  return null;
}

function donorAssetId(offer: OfferRow): string | null {
  for (const raw of [offer.approved_image_key, offer.primary_image_asset_id, offer.image_key]) {
    const key = text(raw);
    if (key && isTrustedProductTypeStorageKey(key)) return czechStorageBaseFromKey(key);
  }
  return null;
}

function isUsableDonor(offer: OfferRow): boolean {
  if (offer.editorial_hide_image === true) return false;
  if (text(offer.id) === "") return false;
  if (!donorAssetId(offer)) return false;
  const status = norm(offer.donor_image_quality_status ?? offer.image_status);
  if (["rejected", "wrong photo", "wrong_photo", "suspect", "broken", "placeholder"].includes(status)) {
    return false;
  }
  const width = numberValue(offer.donor_image_width);
  const height = numberValue(offer.donor_image_height);
  if ((width != null && width < 160) || (height != null && height < 160)) return false;
  return true;
}

function tokenSet(value: string): Set<string> {
  return new Set(value.split(" ").filter((token) => token.length > 1));
}

function jaccard(a: string, b: string): number {
  const aa = tokenSet(a);
  const bb = tokenSet(b);
  if (aa.size === 0 || bb.size === 0) return 0;
  let shared = 0;
  for (const token of aa) if (bb.has(token)) shared += 1;
  return shared / (aa.size + bb.size - shared);
}

function packSignature(offer: OfferRow): string {
  const qty = text(offer.pack_unit_qty ?? offer.unit_base_qty ?? offer.pack_qty);
  const unit = norm(offer.pack_unit ?? offer.unit_base);
  const multi = text(offer.multipack_count);
  return [multi, qty, unit].filter(Boolean).join("x");
}

function requiredVariantTokens(value: string): Set<string> {
  const tokens = new Set<string>();
  const patterns: Array<[string, RegExp]> = [
    ["recky", /\breck(y|a|e)?\b|\bgreek\b/],
    ["bily", /\bbil(y|a|e)?\b/],
    ["platky", /\bplatk/],
    ["blok", /\bblok\b|\bcihla\b/],
    ["strouhany", /\bstrouhan/],
    ["uzeny", /\buzen/],
    ["multipack", /\b\d+\s*x\b|\bmultipack\b/],
  ];
  for (const [token, pattern] of patterns) {
    if (pattern.test(value)) tokens.add(token);
  }
  for (const match of value.matchAll(/\b\d{1,2}\s*%\b/g)) tokens.add(match[0].replace(/\s+/g, ""));
  return tokens;
}

function hasVariantConflict(receiver: OfferRow, donor: OfferRow): boolean {
  const receiverName = norm(`${receiver.normalized_name ?? ""} ${receiver.extracted_name ?? ""}`);
  const donorName = norm(`${donor.normalized_name ?? ""} ${donor.extracted_name ?? ""}`);
  const receiverTokens = requiredVariantTokens(receiverName);
  const donorTokens = requiredVariantTokens(donorName);
  for (const token of receiverTokens) if (!donorTokens.has(token)) return true;
  for (const token of donorTokens) if (!receiverTokens.has(token)) return true;

  const receiverPack = packSignature(receiver);
  const donorPack = packSignature(donor);
  if (receiverPack && donorPack && receiverPack !== donorPack) return true;

  const receiverBrandType = norm(receiver.brand_type);
  const donorBrandType = norm(donor.brand_type);
  if (receiverBrandType && donorBrandType && receiverBrandType !== donorBrandType) return true;

  return false;
}

function exactMatch(a: unknown, b: unknown): boolean {
  const aa = norm(a);
  const bb = norm(b);
  return aa !== "" && aa === bb;
}

function scoreCandidate(receiver: OfferRow, donor: OfferRow, assignedAt: string): CandidateScore | null {
  if (text(receiver.id) === text(donor.id)) return null;
  if (!isUsableDonor(donor)) return null;
  if (hasVariantConflict(receiver, donor)) return null;

  const receiverBrand = norm(receiver.brand);
  const donorBrand = norm(donor.brand);
  const brandMatches = receiverBrand !== "" && receiverBrand === donorBrand;
  const familyMatches = exactMatch(receiver.product_family_key, donor.product_family_key);
  const nameScore = jaccard(
    norm(receiver.normalized_name ?? receiver.extracted_name),
    norm(donor.normalized_name ?? donor.extracted_name),
  );
  const subcategoryMatches = exactMatch(receiver.subcategory, donor.subcategory);
  const clusterMatches = exactMatch(receiver.comparable_group_key, donor.comparable_group_key);
  const packMatches = packSignature(receiver) !== "" && packSignature(receiver) === packSignature(donor);

  let rule: ShadowImageMatchRule | null = null;
  let confidence = 0;
  let sort = 0;

  if (familyMatches) {
    rule = "exact_family_key";
    confidence = brandMatches || receiverBrand === "" ? 0.97 : 0.93;
    sort = 4;
  } else if (nameScore >= 0.82 && (brandMatches || receiverBrand === "")) {
    rule = "strong_normalized_name";
    confidence = Math.min(0.96, 0.88 + nameScore * 0.08);
    sort = 3;
  } else if (brandMatches && subcategoryMatches && packMatches && nameScore >= 0.55) {
    rule = "brand_subcategory_pack";
    confidence = 0.89;
    sort = 2;
  } else if (clusterMatches && brandMatches && nameScore >= 0.6) {
    rule = "canonical_cluster";
    confidence = 0.87;
    sort = 1;
  }

  if (!rule || confidence < SHADOW_IMAGE_CONFIDENCE_THRESHOLD) return null;
  const assetId = donorAssetId(donor);
  const imageUrl = assetId ? getProductTypeImageUrl(assetId) : null;
  if (!assetId || !imageUrl) return null;

  return {
    imageSourceType: "shadow",
    imageUrl,
    donorProductId: text(donor.id),
    donorAssetId: assetId,
    matchingRule: rule,
    matchConfidence: Number(confidence.toFixed(3)),
    assignedAt,
    assignedByVersion: SHADOW_IMAGE_MATCHER_VERSION,
    sort,
  };
}

function rejectedDonors(offer: OfferRow): Set<string> {
  return new Set((offer.image_shadow_rejected_donor_ids ?? []).map((id: unknown) => text(id)).filter(Boolean));
}

export function selectShadowImageFallback(
  receiver: OfferRow,
  candidates: OfferRow[],
  assignedAt = new Date().toISOString(),
): ShadowImageAssignment | null {
  if (hasValidPrimaryImage(receiver)) return null;
  if (boolValue(receiver.image_shadow_disabled)) return null;
  if (receiver.editorial_hide_image === true) return null;

  const rejected = rejectedDonors(receiver);
  const scored = candidates
    .filter((candidate) => !rejected.has(text(candidate.id)))
    .map((candidate) => scoreCandidate(receiver, candidate, assignedAt))
    .filter((candidate): candidate is CandidateScore => candidate != null)
    .sort((a, b) => b.sort - a.sort || b.matchConfidence - a.matchConfidence);

  const best = scored[0];
  if (!best) return null;
  const { sort: _sort, ...assignment } = best;
  void _sort;
  return assignment;
}

export function enrichOffersWithShadowImageFallbacks(
  offers: OfferRow[],
  assignedAt = new Date().toISOString(),
): OfferRow[] {
  const donors = offers.filter(isUsableDonor);
  return offers.map((offer) => {
    if (hasValidPrimaryImage(offer)) {
      return {
        ...offer,
        display_image_source_type: "primary",
      };
    }

    const existingAsset = text(offer.shadow_donor_asset_id);
    const existingUrl =
      existingAsset && isTrustedProductTypeStorageKey(existingAsset)
        ? getProductTypeImageUrl(existingAsset)
        : null;
    if (
      existingUrl &&
      text(offer.shadow_donor_product_id) &&
      text(offer.shadow_match_rule) &&
      !boolValue(offer.image_shadow_disabled)
    ) {
      return {
        ...offer,
        display_image_source_type: "shadow",
        card_image_url: existingUrl,
      };
    }

    const match = selectShadowImageFallback(offer, donors, assignedAt);
    if (!match) {
      return {
        ...offer,
        display_image_source_type: "placeholder",
      };
    }

    return {
      ...offer,
      display_image_source_type: "shadow",
      shadow_donor_product_id: match.donorProductId,
      shadow_donor_asset_id: match.donorAssetId,
      shadow_match_rule: match.matchingRule,
      shadow_match_confidence: match.matchConfidence,
      shadow_assigned_at: match.assignedAt,
      shadow_assigned_by_version: match.assignedByVersion,
      card_image_url: match.imageUrl,
    };
  });
}
