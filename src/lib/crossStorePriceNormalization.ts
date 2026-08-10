import { resolveDisplayPriceModel } from "@/domain/offers/priceModel";
import { compareProducts } from "@/lib/productComparison";
import { resolveConfidenceDecision, type ConfidenceDecision } from "@/lib/confidenceGovernance";
import type { InvariantDecision } from "@/lib/absurdInferenceGuardrails";
import { evaluateCrossStoreInvariant, evaluateWatchlistAlertInvariant } from "@/lib/absurdInferenceGuardrails";
import type { OfferRow } from "@/lib/offerDisplay";
import { isDbTrue } from "@/lib/offerDisplay";
import { parsePrice, round2 } from "@/lib/parsePrice";

export const CROSS_STORE_PRICE_NORMALIZATION_VERSION = "bod62-cross-store-price-normalization-v1";

export type NormalizedBaseUnit = "g" | "ml" | "ks";
export type NormalizedUnitLabel = "1 kg" | "1 l" | "1 ks";
export type PriceMode = "default" | "card" | "both";
export type ComparabilityStatus = "comparable" | "warning" | "blocked";

export type PackParseResult = {
  unitType: NormalizedBaseUnit | null;
  packSize: number | null;
  packCount: number;
  totalBaseQty: number | null;
  unitLabel: NormalizedUnitLabel | null;
  confidence: number;
  source: "db" | "multipack_db" | "name" | "ocr_fallback" | "missing";
  reasons: string[];
};

export type MultipackMeta = {
  kind: "single" | "count_pack" | "x_plus_y_free" | "n_for_price";
  paidCount: number;
  receivedCount: number;
  displayedCount: number;
  effectiveItemPrice: number | null;
  explanation: string;
};

export type NormalizedPriceVariant = {
  mode: "default" | "card";
  rawPrice: number;
  normalizedPrice: number;
  normalizedUnit: NormalizedUnitLabel;
  effectivePackQty: number;
  multipack: MultipackMeta;
};

export type NormalizedOfferPrice = {
  offerId: string;
  storeId: string | null;
  productFamilyKey: string | null;
  comparableGroupKey: string | null;
  categoryKey: string | null;
  subcategoryKey: string | null;
  brandKey: string | null;
  pack: PackParseResult;
  defaultPrice: NormalizedPriceVariant | null;
  cardPrice: NormalizedPriceVariant | null;
  selected: NormalizedPriceVariant | null;
  confidence: ConfidenceDecision;
  comparabilityFlags: string[];
  ui: {
    unitLabel: string | null;
    explanation: string;
    fallbackWording: "none" | "approximate" | "cannot_compare";
  };
  audit: {
    version: string;
    rawPrice: number | null;
    cardRawPrice: number | null;
    normalizedUnit: NormalizedUnitLabel | null;
    packSize: number | null;
    multipackMath: MultipackMeta | null;
    sourceFields: string[];
  };
};

export type CrossStoreDelta = {
  valid: boolean;
  status: ComparabilityStatus;
  anchor: NormalizedOfferPrice;
  candidate: NormalizedOfferPrice;
  selectedMode: "default" | "card";
  absoluteDelta: number | null;
  relativeDeltaPercent: number | null;
  perUnitDelta: number | null;
  claim: "candidate_cheaper" | "anchor_cheaper" | "same_price" | "no_claim";
  invariant: InvariantDecision;
  confidence: ConfidenceDecision;
  reasons: string[];
  ui: {
    label: string;
    explanation: string;
    safeFallback: boolean;
  };
  audit: {
    version: string;
    anchorRawPrice: number | null;
    candidateRawPrice: number | null;
    normalizedUnit: NormalizedUnitLabel | null;
    anchorPack: PackParseResult;
    candidatePack: PackParseResult;
    deltaBasis: "normalized_unit_price";
    priceMode: "default" | "card";
  };
};

function text(value: unknown): string {
  return String(value ?? "").trim();
}

function norm(value: unknown): string {
  return text(value)
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\s+/g, " ");
}

function key(value: unknown): string | null {
  const normalized = norm(value);
  return normalized ? normalized : null;
}

function normalizeUnit(unit: unknown, qty: number): { unit: NormalizedBaseUnit; qty: number; label: NormalizedUnitLabel } | null {
  const raw = norm(unit).replace(/\./g, "");
  if (raw === "kg") return { unit: "g", qty: qty * 1000, label: "1 kg" };
  if (raw === "g") return { unit: "g", qty, label: "1 kg" };
  if (raw === "l") return { unit: "ml", qty: qty * 1000, label: "1 l" };
  if (raw === "ml") return { unit: "ml", qty, label: "1 l" };
  if (["ks", "kus", "kusu", "kousky"].includes(raw)) return { unit: "ks", qty, label: "1 ks" };
  return null;
}

function firstPositive(...values: unknown[]): number | null {
  for (const value of values) {
    const parsed = parsePrice(value);
    if (parsed != null && parsed > 0) return parsed;
  }
  return null;
}

function parsePackFromName(name: string): PackParseResult | null {
  const value = name.replace(/,/g, ".").toLowerCase();
  const multi = value.match(/(?:^|\b)(\d{1,2})\s*[x×]\s*(\d+(?:\.\d+)?)\s*(kg|g|l|ml|ks|kus)\b/i);
  if (multi) {
    const count = Number(multi[1]);
    const qty = Number(multi[2]);
    const converted = normalizeUnit(multi[3], qty);
    if (converted && count > 0) {
      return {
        unitType: converted.unit,
        packSize: converted.qty,
        packCount: count,
        totalBaseQty: round2(converted.qty * count),
        unitLabel: converted.label,
        confidence: 0.82,
        source: "name",
        reasons: ["pack_size_parsed_from_name", "multipack_count_parsed_from_name"],
      };
    }
  }
  const single = value.match(/(?:^|\b)(\d+(?:\.\d+)?)\s*(kg|g|l|ml|ks|kus)\b/i);
  if (!single) return null;
  const converted = normalizeUnit(single[2], Number(single[1]));
  if (!converted) return null;
  return {
    unitType: converted.unit,
    packSize: converted.qty,
    packCount: 1,
    totalBaseQty: converted.qty,
    unitLabel: converted.label,
    confidence: 0.74,
    source: "name",
    reasons: ["pack_size_parsed_from_name"],
  };
}

export function parseComparablePack(offer: Pick<OfferRow, "unit_base" | "unit_base_qty" | "pack_unit" | "pack_unit_qty" | "pack_qty" | "multipack_count" | "multipack_item_qty" | "multipack_total_base_qty" | "extracted_name" | "normalized_name" | "editorial_source_metadata">): PackParseResult {
  const unitBase = text(offer.unit_base || offer.pack_unit);
  const packCount = firstPositive(offer.multipack_count, offer.pack_qty) ?? 1;
  const totalQty = firstPositive(offer.multipack_total_base_qty);
  const itemQty = firstPositive(offer.multipack_item_qty, offer.unit_base_qty, offer.pack_unit_qty);
  const converted = itemQty != null ? normalizeUnit(unitBase, itemQty) : null;

  if (totalQty != null && converted) {
    return {
      unitType: converted.unit,
      packSize: converted.qty,
      packCount,
      totalBaseQty: totalQty,
      unitLabel: converted.label,
      confidence: 0.94,
      source: "multipack_db",
      reasons: ["multipack_total_base_qty_db", "unit_base_db"],
    };
  }
  if (converted) {
    return {
      unitType: converted.unit,
      packSize: converted.qty,
      packCount,
      totalBaseQty: round2(converted.qty * packCount),
      unitLabel: converted.label,
      confidence: 0.9,
      source: "db",
      reasons: ["unit_base_qty_db"],
    };
  }

  const fromName = parsePackFromName(`${offer.normalized_name ?? ""} ${offer.extracted_name ?? ""}`);
  if (fromName) return fromName;

  const metadataPack = offer.editorial_source_metadata?.pack_size_normalized;
  const metadataQty = firstPositive(metadataPack?.value);
  const metadataUnit = typeof metadataPack?.value === "string" ? String(metadataPack.value).replace(/[0-9.,\s]/g, "") : unitBase;
  const metadataConverted = metadataQty != null ? normalizeUnit(metadataUnit, metadataQty) : null;
  if (metadataConverted) {
    return {
      unitType: metadataConverted.unit,
      packSize: metadataConverted.qty,
      packCount,
      totalBaseQty: round2(metadataConverted.qty * packCount),
      unitLabel: metadataConverted.label,
      confidence: Math.min(0.72, metadataPack?.confidence ?? 0.62),
      source: "ocr_fallback",
      reasons: ["pack_size_from_self_healing_or_ocr_fallback"],
    };
  }

  return {
    unitType: null,
    packSize: null,
    packCount: 1,
    totalBaseQty: null,
    unitLabel: null,
    confidence: 0,
    source: "missing",
    reasons: ["missing_pack_size"],
  };
}

function parseMultipackMeta(offer: OfferRow, rawPrice: number, pack: PackParseResult): MultipackMeta {
  const name = norm(`${offer.extracted_name ?? ""} ${offer.normalized_name ?? ""} ${offer.promo_type ?? ""}`);
  const plus = name.match(/\b(\d{1,2})\s*\+\s*(\d{1,2})\b/);
  if (plus) {
    const paid = Number(plus[1]);
    const free = Number(plus[2]);
    const received = paid + free;
    return {
      kind: "x_plus_y_free",
      paidCount: paid,
      receivedCount: received,
      displayedCount: received,
      effectiveItemPrice: received > 0 ? round2(rawPrice / received) : null,
      explanation: `${paid}+${free} zdarma rozpocteno na ${received} kusu`,
    };
  }
  const nFor = name.match(/\b(\d{1,2})\s*(?:za|for)\s*\d+/);
  if (nFor) {
    const count = Number(nFor[1]);
    return {
      kind: "n_for_price",
      paidCount: count,
      receivedCount: count,
      displayedCount: count,
      effectiveItemPrice: count > 0 ? round2(rawPrice / count) : null,
      explanation: `${count} za cenu rozpocteno na kus`,
    };
  }
  if (pack.packCount > 1) {
    return {
      kind: "count_pack",
      paidCount: pack.packCount,
      receivedCount: pack.packCount,
      displayedCount: pack.packCount,
      effectiveItemPrice: round2(rawPrice / pack.packCount),
      explanation: `${pack.packCount}x baleni rozpocteno podle celkoveho mnozstvi`,
    };
  }
  return {
    kind: "single",
    paidCount: 1,
    receivedCount: 1,
    displayedCount: 1,
    effectiveItemPrice: rawPrice,
    explanation: "single item",
  };
}

function normalizedPrice(rawPrice: number, pack: PackParseResult, effectiveQty: number | null): number | null {
  if (!pack.unitType || !pack.unitLabel || !effectiveQty || effectiveQty <= 0) return null;
  if (pack.unitType === "g" || pack.unitType === "ml") return round2((rawPrice / effectiveQty) * 1000);
  return round2(rawPrice / effectiveQty);
}

function variantFor(offer: OfferRow, pack: PackParseResult, rawPrice: number | null, mode: "default" | "card"): NormalizedPriceVariant | null {
  if (rawPrice == null || rawPrice <= 0 || !pack.unitLabel || !pack.totalBaseQty) return null;
  const multipack = parseMultipackMeta(offer, rawPrice, pack);
  const effectiveQty = pack.packSize != null
    ? Math.max(pack.totalBaseQty, pack.packSize * multipack.receivedCount)
    : pack.totalBaseQty;
  const normalized = normalizedPrice(rawPrice, pack, effectiveQty);
  if (normalized == null) return null;
  return {
    mode,
    rawPrice,
    normalizedPrice: normalized,
    normalizedUnit: pack.unitLabel,
    effectivePackQty: effectiveQty,
    multipack,
  };
}

function packConfidenceMetadata(offer: OfferRow): number | null {
  return firstPositive(
    offer.editorial_source_metadata?.pack_size_normalized?.confidence,
    offer.editorial_source_metadata?.unit_base_qty?.confidence,
  );
}

export function normalizeOfferPrice(offer: OfferRow, options: { priceMode?: PriceMode; nowIso?: string } = {}): NormalizedOfferPrice {
  const priceMode = options.priceMode ?? "default";
  const pack = parseComparablePack(offer);
  const priceModel = resolveDisplayPriceModel(offer);
  const defaultRaw = priceModel.effectivePrice;
  const cardRaw = priceModel.priceWithCard ?? (isDbTrue(offer.has_loyalty_card_price) ? parsePrice(offer.price_with_loyalty_card) : null);
  const defaultPrice = priceMode === "card" ? null : variantFor(offer, pack, defaultRaw, "default");
  const cardPrice = priceMode === "default" ? null : variantFor(offer, pack, cardRaw, "card");
  const selected = priceMode === "card" ? cardPrice : priceMode === "both" && cardPrice && defaultPrice && cardPrice.normalizedPrice < defaultPrice.normalizedPrice ? cardPrice : defaultPrice;
  const metadataConfidence = packConfidenceMetadata(offer);
  const confidenceScore = selected ? Math.min(0.96, pack.confidence, metadataConfidence ?? pack.confidence) : null;
  const flags = [
    pack.source === "missing" ? "missing_pack_size" : null,
    pack.confidence < 0.72 ? "low_confidence_pack_size" : null,
    cardPrice && defaultPrice ? "card_price_available_separate_mode" : null,
    selected?.multipack.kind !== "single" ? `multipack_${selected?.multipack.kind}` : null,
  ].filter((item): item is string => item != null);
  const confidence = resolveConfidenceDecision({
    feature: "pricing",
    score: confidenceScore,
    nowIso: options.nowIso,
    evidence: {
      sourceCount: selected ? 3 : 0,
      sourceQuality: pack.confidence,
      pricingConsistency: selected ? 0.9 : 0,
      sourceChain: ["cross_store_price_normalization", pack.source, selected?.mode ?? "no_price"],
      retailerId: offer.store_id == null ? null : String(offer.store_id),
      ruleVersion: CROSS_STORE_PRICE_NORMALIZATION_VERSION,
    },
  });
  return {
    offerId: String(offer.id),
    storeId: offer.store_id == null ? null : String(offer.store_id),
    productFamilyKey: key(offer.product_family_key),
    comparableGroupKey: key(offer.comparable_group_key),
    categoryKey: key(offer.category_canonical ?? offer.category),
    subcategoryKey: key(offer.subcategory_canonical ?? offer.subcategory),
    brandKey: key(offer.brand_canonical ?? offer.brand),
    pack,
    defaultPrice,
    cardPrice,
    selected,
    confidence,
    comparabilityFlags: flags,
    ui: {
      unitLabel: selected?.normalizedUnit ?? null,
      explanation: selected
        ? `${selected.normalizedPrice.toFixed(2)} Kc / ${selected.normalizedUnit}; ${selected.multipack.explanation}${selected.mode === "card" ? "; cena s kartou" : ""}`
        : "Nelze bezpecne vyhodnotit bez velikosti baleni.",
      fallbackWording: selected ? (pack.confidence < 0.82 ? "approximate" : "none") : "cannot_compare",
    },
    audit: {
      version: CROSS_STORE_PRICE_NORMALIZATION_VERSION,
      rawPrice: defaultRaw,
      cardRawPrice: cardRaw,
      normalizedUnit: selected?.normalizedUnit ?? null,
      packSize: pack.totalBaseQty,
      multipackMath: selected?.multipack ?? null,
      sourceFields: pack.reasons,
    },
  };
}

function productCompatible(anchor: OfferRow, candidate: OfferRow): { ok: boolean; reasons: string[] } {
  const comparison = compareProducts(anchor, candidate);
  const reasons = [...comparison.explanation];
  if (comparison.relationType === "NONE") return { ok: false, reasons: [...reasons, "unrelated_product"] };
  const leftBio = /\bbio\b|organic/.test(norm(`${anchor.extracted_name ?? ""} ${anchor.normalized_name ?? ""}`));
  const rightBio = /\bbio\b|organic/.test(norm(`${candidate.extracted_name ?? ""} ${candidate.normalized_name ?? ""}`));
  if (leftBio !== rightBio) return { ok: false, reasons: [...reasons, "bio_quality_mismatch"] };
  if (key(anchor.subcategory_canonical ?? anchor.subcategory) !== key(candidate.subcategory_canonical ?? candidate.subcategory) && comparison.relationType !== "FAMILY") {
    return { ok: false, reasons: [...reasons, "subcategory_mismatch"] };
  }
  return { ok: true, reasons };
}

function quantityCompatible(anchor: PackParseResult, candidate: PackParseResult): { ok: boolean; warning: boolean; reason: string | null } {
  if (!anchor.unitType || !candidate.unitType || !anchor.totalBaseQty || !candidate.totalBaseQty) return { ok: false, warning: false, reason: "missing_pack_size" };
  if (anchor.unitType !== candidate.unitType) return { ok: false, warning: false, reason: "unit_mismatch" };
  const ratio = candidate.totalBaseQty / anchor.totalBaseQty;
  if (ratio >= 0.85 && ratio <= 1.15) return { ok: true, warning: false, reason: null };
  if (ratio >= 0.45 && ratio <= 2.0) return { ok: true, warning: true, reason: "quantity_tolerance_warning" };
  return { ok: false, warning: false, reason: "quantity_threshold_exceeded" };
}

export function calculateCrossStoreDelta(anchorOffer: OfferRow, candidateOffer: OfferRow, options: { priceMode?: PriceMode; nowIso?: string; claimCheaper?: boolean } = {}): CrossStoreDelta {
  const mode = options.priceMode === "card" ? "card" : "default";
  const anchor = normalizeOfferPrice(anchorOffer, { priceMode: options.priceMode ?? "default", nowIso: options.nowIso });
  const candidate = normalizeOfferPrice(candidateOffer, { priceMode: options.priceMode ?? "default", nowIso: options.nowIso });
  const anchorPrice = mode === "card" ? anchor.cardPrice : anchor.defaultPrice;
  const candidatePrice = mode === "card" ? candidate.cardPrice : candidate.defaultPrice;
  const reasons: string[] = [];
  const product = productCompatible(anchorOffer, candidateOffer);
  if (!product.ok) reasons.push(...product.reasons);
  const quantity = quantityCompatible(anchor.pack, candidate.pack);
  if (!quantity.ok && quantity.reason) reasons.push(quantity.reason);
  if (quantity.warning && quantity.reason) reasons.push(quantity.reason);
  if (!anchorPrice || !candidatePrice) reasons.push("missing_normalized_price");
  if (anchor.confidence.failClosed || candidate.confidence.failClosed) reasons.push("low_confidence_normalization");

  const perUnitDelta = anchorPrice && candidatePrice ? round2(candidatePrice.normalizedPrice - anchorPrice.normalizedPrice) : null;
  const relativeDeltaPercent = perUnitDelta != null && anchorPrice ? round2((perUnitDelta / anchorPrice.normalizedPrice) * 100) : null;
  const absoluteDelta = anchorPrice && candidatePrice ? round2(candidatePrice.rawPrice - anchorPrice.rawPrice) : null;
  const claim = perUnitDelta == null
    ? "no_claim"
    : perUnitDelta < -0.01
      ? "candidate_cheaper"
      : perUnitDelta > 0.01
        ? "anchor_cheaper"
        : "same_price";
  const invariant = evaluateCrossStoreInvariant({
    anchor: anchorOffer,
    candidate: candidateOffer,
    priceDelta: perUnitDelta,
    claimCheaper: options.claimCheaper ?? claim === "candidate_cheaper",
    checkedAt: options.nowIso,
  });
  const hardBlocked = reasons.includes("unit_mismatch") || reasons.includes("quantity_threshold_exceeded") || reasons.includes("missing_pack_size") || reasons.includes("missing_normalized_price") || reasons.includes("low_confidence_normalization") || !product.ok || invariant.rejected;
  const valid = !hardBlocked && claim === "candidate_cheaper";
  const status: ComparabilityStatus = hardBlocked ? "blocked" : quantity.warning ? "warning" : "comparable";
  const confidence = resolveConfidenceDecision({
    feature: "pricing",
    score: valid || status === "warning" ? Math.min(anchor.confidence.score ?? 0, candidate.confidence.score ?? 0, quantity.warning ? 0.84 : 0.92) : null,
    nowIso: options.nowIso,
    evidence: {
      sourceCount: valid ? 4 : 1,
      sourceQuality: Math.min(anchor.pack.confidence, candidate.pack.confidence),
      pricingConsistency: invariant.rejected ? 0.1 : 0.9,
      sourceChain: ["cross_store_delta", status, ...reasons],
      retailerId: candidate.storeId,
      ruleVersion: CROSS_STORE_PRICE_NORMALIZATION_VERSION,
    },
  });

  return {
    valid,
    status,
    anchor,
    candidate,
    selectedMode: mode,
    absoluteDelta,
    relativeDeltaPercent,
    perUnitDelta,
    claim: valid ? "candidate_cheaper" : hardBlocked ? "no_claim" : claim,
    invariant,
    confidence,
    reasons,
    ui: {
      label: valid && perUnitDelta != null ? `Levnejsi o ${Math.abs(perUnitDelta).toFixed(2)} Kc / ${anchorPrice?.normalizedUnit}` : "Nelze tvrdit levnejsi",
      explanation: valid
        ? `Porovnano na ${anchorPrice?.normalizedUnit}; ${candidate.ui.explanation}`
        : `Bezpecny fallback: ${reasons.join(", ") || invariant.violations.map((item) => item.code).join(", ") || "no_cheaper_claim"}`,
      safeFallback: !valid,
    },
    audit: {
      version: CROSS_STORE_PRICE_NORMALIZATION_VERSION,
      anchorRawPrice: anchorPrice?.rawPrice ?? null,
      candidateRawPrice: candidatePrice?.rawPrice ?? null,
      normalizedUnit: anchorPrice?.normalizedUnit ?? candidatePrice?.normalizedUnit ?? null,
      anchorPack: anchor.pack,
      candidatePack: candidate.pack,
      deltaBasis: "normalized_unit_price",
      priceMode: mode,
    },
  };
}

export function normalizedPlannerPortionCost(offer: OfferRow, requested: { unit: NormalizedBaseUnit; qty: number }, options: { priceMode?: PriceMode } = {}): { cost: number | null; comparedByUnit: boolean; explanation: string } {
  const normalized = normalizeOfferPrice(offer, { priceMode: options.priceMode ?? "default" });
  const selected = options.priceMode === "card" ? normalized.cardPrice : normalized.selected;
  if (!selected || normalized.pack.unitType !== requested.unit || !selected.effectivePackQty) {
    return { cost: null, comparedByUnit: false, explanation: "planner_safe_fallback_missing_comparable_unit" };
  }
  return {
    cost: round2((selected.rawPrice / selected.effectivePackQty) * requested.qty),
    comparedByUnit: true,
    explanation: `planner portion ${requested.qty}${requested.unit} from normalized ${selected.normalizedPrice}/${selected.normalizedUnit}`,
  };
}

export function validateWatchlistDrop(params: {
  current: OfferRow;
  prior: OfferRow;
  priceMode?: PriceMode;
  minDropPercent?: number;
  nowIso?: string;
}) {
  const delta = calculateCrossStoreDelta(params.prior, params.current, {
    priceMode: params.priceMode ?? "default",
    nowIso: params.nowIso,
    claimCheaper: true,
  });
  const currentPrice = delta.candidate.selected?.normalizedPrice ?? null;
  const priorPrice = delta.anchor.selected?.normalizedPrice ?? null;
  const sameFamily = delta.status !== "blocked" &&
    (delta.anchor.productFamilyKey != null && delta.anchor.productFamilyKey === delta.candidate.productFamilyKey ||
      delta.anchor.comparableGroupKey != null && delta.anchor.comparableGroupKey === delta.candidate.comparableGroupKey);
  const invariant = evaluateWatchlistAlertInvariant({
    entityId: `${params.prior.id}:${params.current.id}`,
    currentPrice,
    priorPrice,
    sameComparableFamily: sameFamily,
    currentStoreId: params.current.store_id == null ? null : String(params.current.store_id),
    priorStoreId: params.prior.store_id == null ? null : String(params.prior.store_id),
    minDropPercent: params.minDropPercent,
    checkedAt: params.nowIso,
  });
  return {
    alertAllowed: delta.valid && !invariant.rejected,
    normalizedDropPercent: currentPrice != null && priorPrice != null ? round2(((priorPrice - currentPrice) / priorPrice) * 100) : null,
    delta,
    invariant,
  };
}
