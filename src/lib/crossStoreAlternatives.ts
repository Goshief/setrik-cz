import { buildOfferPriceSourceOfTruth } from "@/domain/offers/priceSourceOfTruth";
import { normalizeProductNameForMatch } from "@/domain/offers/normalizeName";
import { getDisplayTitle } from "@/lib/displayTitle";
import { isDbTrue, type OfferRow } from "@/lib/offerDisplay";
import { parsePrice } from "@/lib/parsePrice";
import { detectPriceAnomaly } from "@/lib/priceAnomalyDetection";
import { assertSponsoredCannotAffectTruth } from "@/lib/homepage/sponsored/sponsoredIntegrity";
import { compareProducts, type ProductComparisonResult } from "@/lib/productComparison";
import { resolvePromotionExpiry, type UrgencyState } from "@/lib/promotionExpiry";
import { calculateCrossStoreDelta } from "@/lib/crossStorePriceNormalization";

export const CROSS_STORE_ALTERNATIVES_VERSION = "bod46-cross-store-alternatives-v1";
export const CROSS_STORE_MIN_CONFIDENCE = 0.72;

export type CrossStoreMatchRule =
  | "exact_family"
  | "strong_normalized_name"
  | "brand_subcategory_unit"
  | "comparable_group"
  | "guarded_subcategory";

export type CrossStoreAlternative = {
  offer: OfferRow;
  rankScore: number;
  matchRule: CrossStoreMatchRule;
  matchConfidence: number;
  effectivePrice: number;
  unitPrice: number | null;
  priceDelta: number | null;
  discountPercent: number | null;
  urgencyState: UrgencyState;
  urgencyScoreComponent: number;
  sponsored: boolean;
  explanation: string[];
  scoringVersion: string;
};

export type CrossStoreAlternativeContext = {
  limit?: number;
  todayYmd?: string;
  preferredStoreIds?: Array<string | number>;
  blockedPairKeys?: string[];
  includeSameStore?: boolean;
};

type MatchDecision = {
  ok: boolean;
  rule: CrossStoreMatchRule | null;
  confidence: number;
  explanation: string[];
};

type ProductSize = {
  unit: "g" | "ml" | "ks";
  qty: number;
};

const VARIANT_GROUPS = [
  ["platky", "platkovy", "plátky", "plátkový"],
  ["blok", "cihla", "kostka"],
  ["recky", "řecký", "greek"],
  ["bily", "bílý"],
  ["ochuceny", "ochucený", "jahoda", "vanilka", "cokolada", "čokoláda"],
  ["bio", "organic"],
  ["light", "fit", "protein"],
];

function text(value: unknown): string {
  return String(value ?? "").trim();
}

function normalized(value: unknown): string {
  const raw = text(value);
  return raw ? normalizeProductNameForMatch(raw) : "";
}

function displayName(offer: OfferRow): string {
  return getDisplayTitle(offer) || text(offer.normalized_name) || text(offer.extracted_name);
}

function key(value: unknown): string {
  return normalized(value);
}

function equalKey(left: unknown, right: unknown): boolean {
  const a = key(left);
  const b = key(right);
  return a !== "" && a === b;
}

function tokenSet(raw: string): Set<string> {
  return new Set(
    normalized(raw)
      .split(/\s+/)
      .map((token) => token.trim())
      .filter((token) => token.length >= 2),
  );
}

function jaccard(left: Set<string>, right: Set<string>): number {
  if (left.size === 0 || right.size === 0) return 0;
  let intersection = 0;
  for (const token of left) {
    if (right.has(token)) intersection += 1;
  }
  return intersection / (left.size + right.size - intersection);
}

function variantMask(offer: OfferRow): Set<string> {
  const corpus = tokenSet(`${displayName(offer)} ${text(offer.normalized_name)} ${text(offer.subcategory)}`);
  const result = new Set<string>();
  for (let index = 0; index < VARIANT_GROUPS.length; index += 1) {
    const group = VARIANT_GROUPS[index]!;
    if (group.some((token) => corpus.has(normalized(token)))) result.add(String(index));
  }
  const percent = normalized(displayName(offer)).match(/\b(\d{1,2})\s*%/);
  if (percent) result.add(`pct:${percent[1]}`);
  return result;
}

function hasVariantConflict(anchor: OfferRow, candidate: OfferRow): boolean {
  const left = variantMask(anchor);
  const right = variantMask(candidate);
  for (const marker of left) {
    if (!right.has(marker) && (marker.startsWith("pct:") || marker === "0" || marker === "1" || marker === "2" || marker === "3" || marker === "4" || marker === "5" || marker === "6")) {
      return true;
    }
  }
  for (const marker of right) {
    if (!left.has(marker) && (marker.startsWith("pct:") || marker === "0" || marker === "1" || marker === "2" || marker === "3" || marker === "4" || marker === "5" || marker === "6")) {
      return true;
    }
  }
  return false;
}

function productSize(offer: OfferRow): ProductSize | null {
  const unit = text(offer.unit_base ?? offer.pack_unit).toLowerCase();
  const qty =
    parsePrice(offer.unit_base_qty) ??
    parsePrice(offer.multipack_total_base_qty) ??
    parsePrice(offer.pack_unit_qty);
  if (qty == null || qty <= 0) return null;
  if (unit === "kg") return { unit: "g", qty: qty * 1000 };
  if (unit === "g") return { unit: "g", qty };
  if (unit === "l") return { unit: "ml", qty: qty * 1000 };
  if (unit === "ml") return { unit: "ml", qty };
  if (unit === "ks" || unit === "kus") return { unit: "ks", qty };
  return null;
}

function unitCompatible(anchor: OfferRow, candidate: OfferRow): boolean {
  const left = productSize(anchor);
  const right = productSize(candidate);
  if (!left || !right) return equalKey(anchor.unit_base, candidate.unit_base);
  if (left.unit !== right.unit) return false;
  const ratio = right.qty / left.qty;
  return ratio >= 0.7 && ratio <= 1.4;
}

function normalizedUnitPrice(offer: OfferRow, effectivePrice: number): number | null {
  const explicit = parsePrice(offer.unit_price_value);
  if (explicit != null && explicit > 0) return explicit;
  const size = productSize(offer);
  if (!size) return null;
  if (size.unit === "g") return (effectivePrice / size.qty) * 1000;
  if (size.unit === "ml") return (effectivePrice / size.qty) * 1000;
  return effectivePrice / size.qty;
}

function pairKey(left: OfferRow, right: OfferRow): string {
  const ids = [String(left.id), String(right.id)].sort();
  return `${ids[0]}::${ids[1]}`;
}

function isPairBlocked(anchor: OfferRow, candidate: OfferRow, context: CrossStoreAlternativeContext): boolean {
  const blocked = new Set<string>(context.blockedPairKeys ?? []);
  const anchorBlocked = Array.isArray(anchor.cross_store_blocked_offer_ids)
    ? anchor.cross_store_blocked_offer_ids.map(String)
    : [];
  const candidateBlocked = Array.isArray(candidate.cross_store_blocked_offer_ids)
    ? candidate.cross_store_blocked_offer_ids.map(String)
    : [];
  return (
    blocked.has(pairKey(anchor, candidate)) ||
    anchorBlocked.includes(String(candidate.id)) ||
    candidateBlocked.includes(String(anchor.id)) ||
    isDbTrue(anchor.cross_store_match_disabled) ||
    isDbTrue(candidate.cross_store_match_disabled)
  );
}

function decideMatch(
  anchor: OfferRow,
  candidate: OfferRow,
  comparison: ProductComparisonResult,
): MatchDecision {
  const explanation = [...comparison.explanation];
  const nameSimilarity = jaccard(tokenSet(displayName(anchor)), tokenSet(displayName(candidate)));
  const sameBrand = equalKey(anchor.brand, candidate.brand) || equalKey(anchor.brand_canonical, candidate.brand_canonical);
  const sameSubcategory =
    equalKey(anchor.subcategory, candidate.subcategory) ||
    equalKey(anchor.subcategory_canonical, candidate.subcategory_canonical);
  const sameUnit = unitCompatible(anchor, candidate);

  if (hasVariantConflict(anchor, candidate)) {
    return { ok: false, rule: null, confidence: 0, explanation: [...explanation, "variant_guardrail_blocked"] };
  }

  if (comparison.relationType === "FAMILY" && equalKey(anchor.product_family_key, candidate.product_family_key)) {
    return { ok: true, rule: "exact_family", confidence: 0.98, explanation: [...explanation, "exact_family_cross_store"] };
  }

  if (comparison.relationType === "FAMILY") {
    return { ok: true, rule: "comparable_group", confidence: 0.92, explanation: [...explanation, "same_comparable_group"] };
  }

  if (nameSimilarity >= 0.82 && sameUnit && (sameBrand || sameSubcategory)) {
    return {
      ok: true,
      rule: "strong_normalized_name",
      confidence: Math.min(0.94, 0.78 + nameSimilarity * 0.16),
      explanation: [...explanation, `name_similarity_${nameSimilarity.toFixed(3)}`],
    };
  }

  if (sameBrand && sameSubcategory && sameUnit && nameSimilarity >= 0.62) {
    return {
      ok: true,
      rule: "brand_subcategory_unit",
      confidence: Math.min(0.88, 0.7 + nameSimilarity * 0.18),
      explanation: [...explanation, "same_brand_subcategory_unit"],
    };
  }

  if (comparison.relationType === "SUBCATEGORY" && sameBrand && sameUnit && nameSimilarity >= 0.72) {
    return {
      ok: true,
      rule: "guarded_subcategory",
      confidence: 0.72,
      explanation: [...explanation, "guarded_subcategory_fallback"],
    };
  }

  return {
    ok: false,
    rule: null,
    confidence: 0,
    explanation: [...explanation, `insufficient_cross_store_match_${nameSimilarity.toFixed(3)}`],
  };
}

function isExpired(offer: OfferRow, todayYmd?: string): boolean {
  return resolvePromotionExpiry(offer, { todayYmd }).state === "expired";
}

function priceRankComponent(anchorUnit: number | null, candidateUnit: number | null, anchorPrice: number, candidatePrice: number): number {
  const left = anchorUnit ?? anchorPrice;
  const right = candidateUnit ?? candidatePrice;
  if (!Number.isFinite(left) || !Number.isFinite(right) || right <= 0) return 0;
  const relative = (left - right) / Math.max(left, right);
  return Math.max(-25, Math.min(35, relative * 70));
}

export function findCrossStoreAlternatives(
  anchor: OfferRow,
  candidates: OfferRow[],
  context: CrossStoreAlternativeContext = {},
): CrossStoreAlternative[] {
  assertSponsoredCannotAffectTruth({ path: "findCrossStoreAlternatives" });
  const limit = Math.min(Math.max(context.limit ?? 8, 1), 30);
  const preferredStores = new Set((context.preferredStoreIds ?? []).map((value) => String(value)));
  const anchorTruth = buildOfferPriceSourceOfTruth(anchor);
  const anchorEffective = anchorTruth.currentPrice ?? anchorTruth.effectivePrice ?? 0;
  const anchorUnitPrice = anchorEffective > 0 ? normalizedUnitPrice(anchor, anchorEffective) : null;
  const anchorStore = text(anchor.store_id);

  const alternatives: CrossStoreAlternative[] = [];

  for (const candidate of candidates) {
    if (String(candidate.id) === String(anchor.id)) continue;
    if (!context.includeSameStore && anchorStore && text(candidate.store_id) === anchorStore) continue;
    if (isPairBlocked(anchor, candidate, context)) continue;
    if (isExpired(candidate, context.todayYmd)) continue;

    const anomaly = detectPriceAnomaly(candidate);
    if (anomaly.publicBlocked) continue;

    const candTruth = buildOfferPriceSourceOfTruth(candidate);
    const payable = candTruth.currentPrice ?? candTruth.effectivePrice;
    if (payable == null || payable <= 0) continue;

    const comparison = compareProducts(anchor, candidate);
    const match = decideMatch(anchor, candidate, comparison);
    if (!match.ok || !match.rule || match.confidence < CROSS_STORE_MIN_CONFIDENCE) continue;

    const delta = calculateCrossStoreDelta(anchor, candidate, {
      priceMode: "default",
      nowIso: context.todayYmd,
      claimCheaper: true,
    });
    if (!delta.valid) continue;
    const unitPrice = delta.candidate.selected?.normalizedPrice ?? normalizedUnitPrice(candidate, payable);
    const priceDelta = delta.perUnitDelta;
    const urgency = resolvePromotionExpiry(candidate, { todayYmd: context.todayYmd });
    const sponsored = isDbTrue(candidate.editorial_sponsored);
    const preferredStoreBoost = preferredStores.has(text(candidate.store_id)) ? 8 : 0;
    const discountBoost =
      candTruth.discountPercent != null
        ? Math.min(16, Math.max(0, candTruth.discountPercent * 0.28))
        : 0;
    const valueBoost = priceRankComponent(anchorUnitPrice, unitPrice, anchorEffective, payable);
    const rankScore =
      match.confidence * 100 +
      valueBoost +
      discountBoost +
      urgency.scoreComponent * 0.65 +
      preferredStoreBoost;

    alternatives.push({
      offer: {
        ...candidate,
        cross_store_matching_confidence: match.confidence,
        cross_store_alternative_rank_score: Number(rankScore.toFixed(3)),
      },
      rankScore: Number(rankScore.toFixed(3)),
      matchRule: match.rule,
      matchConfidence: match.confidence,
      effectivePrice: payable,
      unitPrice,
      priceDelta,
      discountPercent: candTruth.discountPercent,
      urgencyState: urgency.state,
      urgencyScoreComponent: urgency.scoreComponent,
      sponsored,
      explanation: [
        ...match.explanation,
        `value_component_${valueBoost.toFixed(2)}`,
        `discount_component_${discountBoost.toFixed(2)}`,
        urgency.rankExplanation ?? "urgency_none",
        sponsored ? "editorial_sponsored_flag_no_rank_boost" : "organic_alternative",
        `normalized_delta_${delta.perUnitDelta?.toFixed(2) ?? "missing"}_${delta.audit.normalizedUnit ?? "unit"}`,
        delta.ui.explanation,
      ],
      scoringVersion: CROSS_STORE_ALTERNATIVES_VERSION,
    });
  }

  return alternatives
    .sort((left, right) => {
      if (left.rankScore !== right.rankScore) return right.rankScore - left.rankScore;
      if (left.matchConfidence !== right.matchConfidence) return right.matchConfidence - left.matchConfidence;
      if (left.effectivePrice !== right.effectivePrice) return left.effectivePrice - right.effectivePrice;
      return String(left.offer.id).localeCompare(String(right.offer.id), "cs-CZ");
    })
    .slice(0, limit);
}
