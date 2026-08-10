import type { OfferRow } from "@/lib/offerDisplay";
import { parseOfferDateYmd } from "@/lib/offerDisplay";
import { normalizeProductNameForMatch } from "@/domain/offers/normalizeName";
import { normalizeOfferPrice, parseComparablePack } from "@/lib/crossStorePriceNormalization";
import { evaluateOfferInvariants } from "@/lib/absurdInferenceGuardrails";

export const OFFER_IDENTITY_DEDUP_VERSION = "bod69-offer-identity-dedup-v1";

export type OfferSourceLayer = "feed" | "ocr" | "fallback" | "self_healing" | "historical" | "admin";
export type OfferDedupAction = "canonical" | "merged" | "kept_separate" | "conflict" | "needs_review";
export type OfferConflictReason =
  | "store_mismatch"
  | "promo_variant_mismatch"
  | "pack_size_mismatch"
  | "price_context_mismatch"
  | "validity_period_mismatch"
  | "low_confidence"
  | "invariant_rejected";

export type OfferIdentity = {
  canonicalKey: string;
  productKey: string;
  storeKey: string;
  promoKey: string;
  packKey: string;
  priceContextKey: string;
  validityKey: string;
  temporalContinuityKey: string;
  comparableKey: string;
  sourceLayer: OfferSourceLayer;
  confidence: number;
  reasons: string[];
};

export type SourceMapping = {
  sourceOfferId: string;
  sourceLayer: OfferSourceLayer;
  canonicalKey: string;
  confidence: number;
  action: OfferDedupAction;
  reasons: string[];
};

export type MergeLog = {
  canonicalKey: string;
  canonicalOfferId: string;
  sourceOfferIds: string[];
  winnerSource: OfferSourceLayer;
  mergedSources: SourceMapping[];
  conflicts: Array<{ sourceOfferId: string; reason: OfferConflictReason; detail: string }>;
  ruleVersion: string;
};

export type CanonicalOffer = {
  canonicalKey: string;
  offer: OfferRow;
  identity: OfferIdentity;
  sourceMappings: SourceMapping[];
  mergeLog: MergeLog;
};

export type DedupResult = {
  canonicalOffers: CanonicalOffer[];
  mappings: SourceMapping[];
  mergeLogs: MergeLog[];
  conflicts: MergeLog["conflicts"];
  stats: {
    inputCount: number;
    canonicalCount: number;
    mergedCount: number;
    keptSeparateCount: number;
    reviewCount: number;
    bounded: boolean;
    bucketCount: number;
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
    .replace(/[^a-z0-9]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function slug(value: unknown, fallback = "unknown"): string {
  return norm(value).replace(/\s+/g, "-") || fallback;
}

function hashText(input: string): string {
  let hash = 0x811c9dc5;
  for (let index = 0; index < input.length; index += 1) {
    hash ^= input.charCodeAt(index);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(16).padStart(8, "0");
}

function numeric(value: unknown): number | null {
  const n = Number(String(value ?? "").replace(",", "."));
  return Number.isFinite(n) ? n : null;
}

function sourceLayer(offer: OfferRow): OfferSourceLayer {
  const source = norm(offer.source_type ?? offer.source_table ?? offer.price_total_type);
  const inferenceType = norm(offer.editorial_source_metadata?.price_total?.inference_type);
  if (source.includes("ocr") || inferenceType.includes("ocr")) return "ocr";
  if (source.includes("self") || Object.values(offer.editorial_source_metadata ?? {}).some((meta) => norm(meta.inference_type).includes("self_healing"))) return "self_healing";
  if (source.includes("fallback") || source.includes("inferred")) return "fallback";
  if (source.includes("histor")) return "historical";
  if (source.includes("admin") || source.includes("override")) return "admin";
  return "feed";
}

function productKey(offer: OfferRow): string {
  const family = slug(offer.product_family_key, "");
  if (family) return `family:${family}`;
  const comparable = slug(offer.comparable_group_key, "");
  if (comparable) return `comparable:${comparable}`;
  const name = slug([offer.brand, offer.normalized_name ?? offer.extracted_name].filter(Boolean).join(" "), "");
  return `name:${name || hashText(String(offer.id))}`;
}

function packKey(offer: OfferRow): { key: string; confidence: number } {
  const pack = parseComparablePack(offer);
  if (!pack.totalBaseQty || !pack.unitType) {
    const qty = numeric(offer.unit_base_qty ?? offer.pack_unit_qty ?? offer.multipack_item_qty);
    const unit = slug(offer.unit_base ?? offer.pack_unit, "");
    const multi = numeric(offer.multipack_count) ?? 1;
    if (qty != null && qty > 0 && unit && unit !== "ks") {
      const total = Math.round(qty * Math.max(1, multi) * 1000) / 1000;
      return { key: `pack:${total}:${unit}:x${Math.max(1, multi)}`, confidence: 0.78 };
    }
    return { key: "pack:missing", confidence: 0.45 };
  }
  const qty = Math.round(pack.totalBaseQty * 1000) / 1000;
  const multi = pack.packCount ?? 1;
  return {
    key: `pack:${qty}:${pack.unitType}:x${multi}`,
    confidence: pack.confidence,
  };
}

function promoKey(offer: OfferRow): string {
  const promo = slug(offer.promo_type ?? "standard_offer");
  const hasCard = offer.has_loyalty_card_price === true || norm(offer.has_loyalty_card_price) === "true" || offer.price_with_loyalty_card != null;
  const multipack = numeric(offer.multipack_count);
  return [
    promo || "standard-offer",
    hasCard ? "card" : "default",
    multipack && multipack > 1 ? `multi-${multipack}` : "single",
  ].join(":");
}

function priceContextKey(offer: OfferRow): string {
  const normalized = normalizeOfferPrice(offer);
  const selected = normalized.defaultPrice ?? normalized.cardPrice;
  if (!selected) return "price:missing";
  const priceBucket = Math.round(selected.rawPrice * 20) / 20;
  return `price:${priceBucket}:${selected.mode ?? "default"}:${selected.normalizedUnit ?? "raw"}`;
}

function validityKey(offer: OfferRow): string {
  const from = parseOfferDateYmd(offer.valid_from) ?? "open";
  const to = parseOfferDateYmd(offer.valid_to) ?? "open";
  return `${from}:${to}`;
}

function temporalKey(offer: OfferRow): string {
  const to = parseOfferDateYmd(offer.valid_to);
  const from = parseOfferDateYmd(offer.valid_from);
  const ymd = from ?? to ?? "unknown";
  return ymd.slice(0, 7);
}

function comparableKey(offer: OfferRow): string {
  return [
    productKey(offer),
    slug(offer.store_id, "any-store"),
    packKey(offer).key,
  ].join("|");
}

function identityConfidence(offer: OfferRow, packConfidence: number): number {
  const priceMeta = offer.editorial_source_metadata?.price_total;
  const sourceConfidence = numeric(priceMeta?.confidence) ?? (offer.price_total_type === "inferred" ? 0.7 : 0.94);
  const familyConfidence = offer.product_family_key ? 0.94 : offer.comparable_group_key ? 0.82 : 0.68;
  const invariant = evaluateOfferInvariants(offer, { feature: "ranking" });
  if (invariant.rejected) return 0.2;
  return Number(Math.min(0.98, Math.max(0.15, familyConfidence * 0.36 + packConfidence * 0.25 + sourceConfidence * 0.24 + 0.15)).toFixed(3));
}

export function buildOfferIdentity(offer: OfferRow): OfferIdentity {
  const pack = packKey(offer);
  const source = sourceLayer(offer);
  const identity: OfferIdentity = {
    productKey: productKey(offer),
    storeKey: slug(offer.store_id, "unknown-store"),
    promoKey: promoKey(offer),
    packKey: pack.key,
    priceContextKey: priceContextKey(offer),
    validityKey: validityKey(offer),
    temporalContinuityKey: temporalKey(offer),
    comparableKey: comparableKey(offer),
    sourceLayer: source,
    confidence: identityConfidence(offer, pack.confidence),
    reasons: [],
    canonicalKey: "",
  };
  identity.canonicalKey = [
    identity.productKey,
    identity.storeKey,
    identity.promoKey,
    identity.packKey,
    identity.priceContextKey,
    identity.validityKey,
  ].join("|");
  identity.reasons = [
    "identity_product_store_promo_pack_price_validity",
    `source:${source}`,
    `pack_confidence:${pack.confidence.toFixed(2)}`,
    `temporal:${identity.temporalContinuityKey}`,
  ];
  return identity;
}

function winnerScore(offer: OfferRow, identity: OfferIdentity): number {
  const sourceWeight: Record<OfferSourceLayer, number> = {
    admin: 100,
    feed: 86,
    self_healing: 78,
    ocr: 72,
    fallback: 58,
    historical: 40,
  };
  const price = numeric(offer.price_total) == null ? -10 : 8;
  return sourceWeight[identity.sourceLayer] + identity.confidence * 20 + price;
}

function conflictBetween(a: OfferIdentity, b: OfferIdentity): OfferConflictReason | null {
  if (a.storeKey !== b.storeKey) return "store_mismatch";
  if (a.promoKey !== b.promoKey) return "promo_variant_mismatch";
  if (a.packKey !== b.packKey) return "pack_size_mismatch";
  if (a.priceContextKey !== b.priceContextKey) return "price_context_mismatch";
  if (a.validityKey !== b.validityKey) return "validity_period_mismatch";
  if (Math.min(a.confidence, b.confidence) < 0.72) return "low_confidence";
  return null;
}

function withCanonicalMetadata(offer: OfferRow, identity: OfferIdentity, mappings: SourceMapping[]): OfferRow {
  return {
    ...offer,
    duplicate_candidate_key: identity.canonicalKey,
    editorial_source_metadata: {
      ...(offer.editorial_source_metadata ?? {}),
      canonical_offer_identity: {
        source: "calculated",
        confidence: identity.confidence,
        updated_at: new Date(0).toISOString(),
        pipeline_version: OFFER_IDENTITY_DEDUP_VERSION,
        value: {
          ...identity,
          sourceMappings: mappings.map((item) => ({
            sourceOfferId: item.sourceOfferId,
            sourceLayer: item.sourceLayer,
            action: item.action,
            confidence: item.confidence,
          })),
        },
        inference_used: false,
        inference_type: "offer_identity_dedup",
        source_fields_used: ["product_family_key", "store_id", "promo_type", "pack_size", "price_context", "validity"],
        formula_or_rule_id: "identity_product_store_promo_pack_price_validity",
        computed_at: new Date(0).toISOString(),
        computed_by_version: OFFER_IDENTITY_DEDUP_VERSION,
      },
    },
  };
}

export function dedupeOffersByIdentity(offers: OfferRow[], options: { maxCandidates?: number } = {}): DedupResult {
  const max = Math.min(Math.max(options.maxCandidates ?? offers.length, 1), 10000);
  const scanned = offers.slice(0, max).map((offer) => ({ offer, identity: buildOfferIdentity(offer) }));
  const buckets = new Map<string, Array<{ offer: OfferRow; identity: OfferIdentity }>>();
  for (const item of scanned) {
    const bucketKey = item.identity.comparableKey;
    const bucket = buckets.get(bucketKey) ?? [];
    bucket.push(item);
    buckets.set(bucketKey, bucket);
  }

  const canonicalOffers: CanonicalOffer[] = [];
  const mappings: SourceMapping[] = [];
  const mergeLogs: MergeLog[] = [];
  const conflicts: MergeLog["conflicts"] = [];
  let keptSeparateCount = 0;
  let reviewCount = 0;

  for (const bucket of buckets.values()) {
    const groups = new Map<string, Array<{ offer: OfferRow; identity: OfferIdentity }>>();
    for (const item of bucket) {
      const group = groups.get(item.identity.canonicalKey) ?? [];
      group.push(item);
      groups.set(item.identity.canonicalKey, group);
    }

    for (const group of groups.values()) {
      const sorted = [...group].sort((a, b) => winnerScore(b.offer, b.identity) - winnerScore(a.offer, a.identity));
      const winner = sorted[0]!;
      const groupMappings: SourceMapping[] = [];
      const groupConflicts: MergeLog["conflicts"] = [];
      for (const item of sorted) {
        const conflict = conflictBetween(winner.identity, item.identity);
        const isWinner = item.offer.id === winner.offer.id;
        const lowConfidence = item.identity.confidence < 0.72;
        const action: OfferDedupAction = isWinner
          ? "canonical"
          : conflict
            ? "kept_separate"
            : lowConfidence
              ? "needs_review"
              : "merged";
        if (conflict && !isWinner) {
          groupConflicts.push({
            sourceOfferId: String(item.offer.id),
            reason: conflict,
            detail: `${item.identity.canonicalKey} kept from ${winner.identity.canonicalKey}`,
          });
        }
        if (action === "kept_separate") keptSeparateCount += 1;
        if (action === "needs_review") reviewCount += 1;
        const mapping: SourceMapping = {
          sourceOfferId: String(item.offer.id),
          sourceLayer: item.identity.sourceLayer,
          canonicalKey: winner.identity.canonicalKey,
          confidence: item.identity.confidence,
          action,
          reasons: item.identity.reasons,
        };
        groupMappings.push(mapping);
        mappings.push(mapping);
      }
      const log: MergeLog = {
        canonicalKey: winner.identity.canonicalKey,
        canonicalOfferId: String(winner.offer.id),
        sourceOfferIds: sorted.map((item) => String(item.offer.id)),
        winnerSource: winner.identity.sourceLayer,
        mergedSources: groupMappings,
        conflicts: groupConflicts,
        ruleVersion: OFFER_IDENTITY_DEDUP_VERSION,
      };
      conflicts.push(...groupConflicts);
      mergeLogs.push(log);
      canonicalOffers.push({
        canonicalKey: winner.identity.canonicalKey,
        offer: withCanonicalMetadata(winner.offer, winner.identity, groupMappings),
        identity: winner.identity,
        sourceMappings: groupMappings,
        mergeLog: log,
      });
    }
  }

  return {
    canonicalOffers,
    mappings,
    mergeLogs,
    conflicts,
    stats: {
      inputCount: offers.length,
      canonicalCount: canonicalOffers.length,
      mergedCount: mappings.filter((item) => item.action === "merged").length,
      keptSeparateCount,
      reviewCount,
      bounded: offers.length <= max && offers.length <= 10000,
      bucketCount: buckets.size,
    },
  };
}

export function canonicalOfferKeyFor(offer: OfferRow): string {
  const existing = offer.editorial_source_metadata?.canonical_offer_identity?.value;
  if (existing && typeof existing === "object" && typeof (existing as { canonicalKey?: unknown }).canonicalKey === "string") {
    return (existing as { canonicalKey: string }).canonicalKey;
  }
  return buildOfferIdentity(offer).canonicalKey;
}

export function dedupeCartOfferInputs(offers: OfferRow[]): OfferRow[] {
  return dedupeOffersByIdentity(offers).canonicalOffers.map((item) => item.offer);
}

export function dedupeWatchlistOffers(offers: OfferRow[]): OfferRow[] {
  const seen = new Set<string>();
  const out: OfferRow[] = [];
  for (const item of dedupeOffersByIdentity(offers).canonicalOffers) {
    const key = item.identity.canonicalKey;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(item.offer);
  }
  return out;
}

export function dedupeExportLines<T extends { offer?: OfferRow | null; offerId?: string | null; canonicalOfferKey?: string | null }>(lines: T[]): T[] {
  const seen = new Set<string>();
  const out: T[] = [];
  for (const line of lines) {
    const key = line.canonicalOfferKey ?? (line.offer ? canonicalOfferKeyFor(line.offer) : String(line.offerId ?? ""));
    if (!key || seen.has(key)) continue;
    seen.add(key);
    out.push(line);
  }
  return out;
}

export function textSimilarityForDedup(a: OfferRow, b: OfferRow): number {
  const left = new Set(normalizeProductNameForMatch([a.brand, a.normalized_name ?? a.extracted_name].filter(Boolean).join(" ")).split(/\s+/).filter(Boolean));
  const right = new Set(normalizeProductNameForMatch([b.brand, b.normalized_name ?? b.extracted_name].filter(Boolean).join(" ")).split(/\s+/).filter(Boolean));
  if (left.size === 0 || right.size === 0) return 0;
  const overlap = [...left].filter((item) => right.has(item)).length;
  return Number((overlap / Math.max(left.size, right.size)).toFixed(3));
}
