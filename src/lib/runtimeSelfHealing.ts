import { createInferenceAuditEvent } from "@/lib/bod98AiInferenceAuditTrail";
import { appendInferenceAuditEventNdjson } from "@/lib/bod98InferenceAuditAppendOnly";
import { brandCanonical, canonicalizeNormalizedName, subcategoryCanonical } from "@/lib/canonicalFields";
import { computeProductFamilyDerivation } from "@/lib/computeProductFamilyKey";
import { computePromoDerivation, type PromoType } from "@/lib/computePromoType";
import { normalizeBrandTypeValue } from "@/lib/brandTypePresentation";
import { normalizeProductNameForMatch } from "@/domain/offers/normalizeName";
import type { OfferRow } from "@/lib/offerDisplay";
import { resolveConfidenceDecision } from "@/lib/confidenceGovernance";

export const RUNTIME_SELF_HEALING_VERSION = "bod53-runtime-self-healing-v1";

export type HealedFieldName =
  | "subcategory"
  | "subcategory_canonical"
  | "brand_type"
  | "promo_type"
  | "product_family_key";

export type HealingConfidenceBand = "high" | "medium" | "low";
export type HealingUse = "ranking" | "ui" | "planner" | "watchlist" | "export" | "admin_queue";
export type HealingIssueKind = "missing" | "empty" | "invalid_enum" | "legacy_value" | "conflict";
export type HealingSource =
  | "explicit_import"
  | "trusted_ocr_rescue"
  | "historical_same_product_memory"
  | "image_shadow_match"
  | "family_sibling"
  | "semantic_fallback"
  | "admin_approved";

export type HistoricalProductMemory = {
  product_family_key?: string | null;
  subcategory?: string | null;
  subcategory_canonical?: string | null;
  brand_type?: string | null;
  promo_type?: string | null;
  normalized_name?: string | null;
  brand_canonical?: string | null;
  match_confidence: number;
  observed_at?: string | null;
};

export type RuntimeHealingOptions = {
  historicalMemory?: HistoricalProductMemory[];
  siblingOffers?: OfferRow[];
  nowIso?: string;
};

export type FieldHealingAudit = {
  field: HealedFieldName;
  originalValue: unknown;
  healedValue: unknown;
  confidence: number;
  confidenceBand: HealingConfidenceBand;
  source: HealingSource;
  sourceChain: HealingSource[];
  issueKinds: HealingIssueKind[];
  evidence: string[];
  allowedUses: HealingUse[];
  failClosed: boolean;
  ruleVersion: string;
  healedAt: string;
};

export type RuntimeHealingAudit = {
  version: string;
  healedAt: string;
  fields: Partial<Record<HealedFieldName, FieldHealingAudit>>;
  debt: {
    brokenFieldCount: number;
    lowConfidenceFieldCount: number;
    adminQueueRequired: boolean;
    retailerId: string | null;
    importBatchId: string | number | null;
  };
  performance: {
    historicalCandidatesScanned: number;
    siblingCandidatesScanned: number;
    bounded: boolean;
  };
  truthLayerWrite: "none";
};

type Candidate = Omit<FieldHealingAudit, "field" | "healedAt" | "ruleVersion">;

const VALID_PROMO_TYPES = new Set(["flyer", "loyalty_card", "sale_price", "standard_offer"]);
const LEGACY_PROMO_TYPES = new Map<string, PromoType>([
  ["loyalty", "loyalty_card"],
  ["card", "loyalty_card"],
  ["discount", "sale_price"],
  ["sale", "sale_price"],
  ["standard", "standard_offer"],
]);
const PRIVATE_LABELS: Record<string, string[]> = {
  lidl: ["pilos", "pikok", "cien", "freshona", "milbona"],
  kaufland: ["k-classic", "k-bio", "k-jarmark", "k-free"],
  tesco: ["tesco", "tesco finest", "tesco value"],
};

function trimToNull(value: unknown): string | null {
  if (value == null) return null;
  const text = String(value).trim();
  return text === "" ? null : text;
}

function issueForValue(value: unknown, valid?: Set<string>, legacy?: Map<string, unknown>): HealingIssueKind[] {
  if (value == null) return ["missing"];
  const text = trimToNull(value);
  if (!text) return ["empty"];
  const normalized = text.toLowerCase();
  if (legacy?.has(normalized)) return ["legacy_value"];
  if (valid && !valid.has(normalized)) return ["invalid_enum"];
  return [];
}

function band(confidence: number): HealingConfidenceBand {
  if (confidence >= 0.82) return "high";
  if (confidence >= 0.62) return "medium";
  return "low";
}

function allowedUses(field: HealedFieldName, confidence: number): HealingUse[] {
  const confidenceBand = band(confidence);
  if (confidenceBand === "low") return ["admin_queue"];
  if (field === "promo_type") {
    return confidenceBand === "high" ? ["ui", "ranking", "export"] : ["ui", "admin_queue"];
  }
  if (field === "product_family_key") {
    return confidenceBand === "high" ? ["ui", "ranking", "planner", "watchlist", "export"] : ["ui", "planner", "admin_queue"];
  }
  if (confidenceBand === "high") return ["ui", "ranking", "planner", "watchlist", "export"];
  return ["ui", "planner", "admin_queue"];
}

function candidate(
  originalValue: unknown,
  healedValue: unknown,
  confidence: number,
  source: HealingSource,
  issueKinds: HealingIssueKind[],
  evidence: string[],
  sourceChain: HealingSource[] = [source],
): Candidate {
  return {
    originalValue,
    healedValue,
    confidence,
    confidenceBand: band(confidence),
    source,
    sourceChain,
    issueKinds,
    evidence,
    allowedUses: [],
    failClosed: confidence < 0.62,
  };
}

function finalize(field: HealedFieldName, c: Candidate, healedAt: string): FieldHealingAudit {
  return {
    ...c,
    field,
    allowedUses: c.failClosed ? ["admin_queue"] : allowedUses(field, c.confidence),
    ruleVersion: RUNTIME_SELF_HEALING_VERSION,
    healedAt,
  };
}

function fieldMeta(audit: FieldHealingAudit) {
  const governance = resolveConfidenceDecision({
    feature:
      audit.field === "product_family_key"
        ? "family_key"
        : audit.field === "promo_type"
          ? "promo_badge"
          : "taxonomy",
    score: audit.confidence,
    evidence: {
      sourceCount: audit.evidence.length,
      sourceQuality: audit.confidence,
      historicalMatch: audit.sourceChain.includes("historical_same_product_memory") ? audit.confidence : undefined,
      ocrAlignment: audit.sourceChain.includes("trusted_ocr_rescue") ? audit.confidence : undefined,
      taxonomyCertainty: audit.field.includes("subcategory") ? audit.confidence : undefined,
      sourceChain: audit.sourceChain,
      observedAt: audit.healedAt,
      ruleVersion: audit.ruleVersion,
    },
  });
  return {
    source: "inferred" as const,
    confidence: audit.confidence,
    updated_at: audit.healedAt,
    pipeline_version: audit.ruleVersion,
    value: audit.healedValue,
    inference_used: true,
    inference_type: "runtime_self_healing",
    source_fields_used: audit.evidence,
    formula_or_rule_id: audit.sourceChain.join(">"),
    computed_at: audit.healedAt,
    computed_by_version: audit.ruleVersion,
    confidence_bucket: governance.bucket,
    confidence_ui_label: governance.uiLabel,
    downstream_actions: governance.actions,
  };
}

function corpus(row: Record<string, unknown>): string {
  return normalizeProductNameForMatch(
    [
      row.normalized_name,
      row.extracted_name,
      row.category,
      row.subcategory,
      row.brand,
      ...(Array.isArray(row.ocr_fragments) ? row.ocr_fragments : []),
      row.ocr_headline,
      row.promo_headline,
    ]
      .filter(Boolean)
      .join(" "),
  );
}

function inferSubcategory(row: Record<string, unknown>, options: RuntimeHealingOptions, issues: HealingIssueKind[]): Candidate | null {
  const original = row.subcategory;
  const text = corpus(row);
  const rules: Array<[string, string, number]> = [
    ["maslo", "Maslo", 0.88],
    ["jogurt", "Jogurty", 0.86],
    ["eidam", "Syr", 0.84],
    ["syr", "Syr", 0.82],
    ["rohlik", "Pecivo", 0.84],
    ["chleb", "Pecivo", 0.84],
    ["kureci", "Drubezi maso", 0.84],
    ["mlete maso", "Maso", 0.84],
    ["testoviny", "Testoviny", 0.82],
    ["rajcata", "Zelenina", 0.78],
  ];
  const match = rules.find(([needle]) => text.includes(normalizeProductNameForMatch(needle)));
  if (match) {
    return candidate(original, match[1], match[2], "semantic_fallback", issues, ["normalized_name", "extracted_name", "category", "ocr_fragments"]);
  }
  const sibling = (options.siblingOffers ?? []).slice(0, 80).find((offer) => trimToNull(offer.subcategory));
  if (sibling?.subcategory) {
    return candidate(original, sibling.subcategory, 0.72, "family_sibling", issues, ["sibling_offers.subcategory"], ["family_sibling", "semantic_fallback"]);
  }
  return candidate(original, null, 0.2, "semantic_fallback", issues, ["no_subcategory_evidence"]);
}

function inferBrandType(row: Record<string, unknown>, options: RuntimeHealingOptions, issues: HealingIssueKind[]): Candidate | null {
  const original = row.brand_type;
  const normalized = normalizeBrandTypeValue(original);
  if (normalized) return null;
  const store = String(row.store_id ?? "").trim().toLowerCase();
  const brand = String(row.brand ?? row.brand_canonical ?? "").trim().toLowerCase();
  if (store && brand && (PRIVATE_LABELS[store] ?? []).some((prefix) => brand.startsWith(prefix))) {
    return candidate(original, "private_label", 0.91, "semantic_fallback", issues, ["store_id", "brand"]);
  }
  const historical = (options.historicalMemory ?? []).slice(0, 40).find(
    (item) => item.match_confidence >= 0.86 && normalizeBrandTypeValue(item.brand_type),
  );
  if (historical?.brand_type) {
    return candidate(original, normalizeBrandTypeValue(historical.brand_type), Math.min(0.86, historical.match_confidence), "historical_same_product_memory", issues, ["historical_memory.brand_type", "historical_memory.match_confidence"]);
  }
  if (brand) return candidate(original, "manufacturer", 0.66, "semantic_fallback", issues, ["brand"], ["semantic_fallback"]);
  return candidate(original, null, 0.2, "semantic_fallback", issues, ["no_brand_evidence"]);
}

function inferPromoType(row: Record<string, unknown>, options: RuntimeHealingOptions, issues: HealingIssueKind[]): Candidate | null {
  const original = row.promo_type;
  const explicit = trimToNull(original)?.toLowerCase() ?? null;
  if (explicit && VALID_PROMO_TYPES.has(explicit)) return null;
  if (explicit && LEGACY_PROMO_TYPES.has(explicit)) {
    return candidate(original, LEGACY_PROMO_TYPES.get(explicit), 0.9, "explicit_import", issues, ["promo_type.legacy_map"]);
  }
  const derived = computePromoDerivation(row);
  const priceEvidence =
    derived.audit.source === "derived_loyalty" || derived.audit.source === "derived_sale";
  const ocr = corpus(row);
  const ocrPromo = ocr.includes("2+1") || ocr.includes("-50") || ocr.includes("sleva") || ocr.includes("akce");
  if (priceEvidence) {
    return candidate(original, derived.promo_type, ocrPromo ? 0.93 : 0.86, ocrPromo ? "trusted_ocr_rescue" : "semantic_fallback", issues, ["price_total", "price_standard", "price_after_sale", "price_with_loyalty_card", "ocr_fragments"]);
  }
  const historical = (options.historicalMemory ?? []).slice(0, 40).find(
    (item) => item.match_confidence >= 0.9 && item.promo_type && VALID_PROMO_TYPES.has(item.promo_type),
  );
  if (historical?.promo_type && derived.promo_type !== "standard_offer") {
    return candidate(original, historical.promo_type, 0.74, "historical_same_product_memory", issues, ["historical_memory.promo_type", "pricing_compatible"]);
  }
  return candidate(original, null, 0.31, "trusted_ocr_rescue", issues, ["promo_type_high_risk_fail_closed"]);
}

function inferFamilyKey(row: Record<string, unknown>, options: RuntimeHealingOptions, issues: HealingIssueKind[]): Candidate | null {
  const original = row.product_family_key;
  const name = canonicalizeNormalizedName(trimToNull(row.normalized_name) ?? trimToNull(row.extracted_name));
  const brand = brandCanonical(row.brand_canonical ?? row.brand);
  const derived = computeProductFamilyDerivation(brand, name);
  if (derived.key) {
    return candidate(original, derived.key, 0.88, "semantic_fallback", issues, ["brand", "normalized_name", "pack_size_normalized"]);
  }
  const historical = (options.historicalMemory ?? []).slice(0, 40).find(
    (item) => item.match_confidence >= 0.88 && trimToNull(item.product_family_key),
  );
  if (historical?.product_family_key) {
    return candidate(original, historical.product_family_key, Math.min(0.86, historical.match_confidence), "historical_same_product_memory", issues, ["historical_memory.product_family_key", "historical_memory.match_confidence"]);
  }
  return candidate(original, null, 0.25, "semantic_fallback", issues, ["no_family_key_evidence"]);
}

export function applyRuntimeSelfHealing<T extends OfferRow>(
  offer: T,
  options: RuntimeHealingOptions = {},
  bod98Audit?: { entityType: string; entityId: string } | null,
): T & { runtime_self_healing: RuntimeHealingAudit } {
  const healedAt = options.nowIso ?? new Date().toISOString();
  const fields: RuntimeHealingAudit["fields"] = {};
  const next: T = { ...offer };

  const subIssues = issueForValue(offer.subcategory);
  if (subIssues.length > 0) {
    const audit = finalize("subcategory", inferSubcategory(offer, options, subIssues)!, healedAt);
    fields.subcategory = audit;
    if (!audit.failClosed && typeof audit.healedValue === "string") {
      next.subcategory = audit.healedValue;
      next.subcategory_canonical = subcategoryCanonical(audit.healedValue);
      fields.subcategory_canonical = finalize(
        "subcategory_canonical",
        candidate(offer.subcategory_canonical, next.subcategory_canonical, audit.confidence, audit.source, subIssues, audit.evidence, audit.sourceChain),
        healedAt,
      );
    }
  }

  const brandIssues = issueForValue(offer.brand_type, new Set(["private_label", "manufacturer"]));
  if (brandIssues.length > 0) {
    const audit = finalize("brand_type", inferBrandType(next, options, brandIssues)!, healedAt);
    fields.brand_type = audit;
    if (!audit.failClosed && typeof audit.healedValue === "string") next.brand_type = audit.healedValue;
  }

  const promoIssues = issueForValue(offer.promo_type, VALID_PROMO_TYPES, LEGACY_PROMO_TYPES);
  if (promoIssues.length > 0) {
    const audit = finalize("promo_type", inferPromoType(next, options, promoIssues)!, healedAt);
    fields.promo_type = audit;
    if (!audit.failClosed && typeof audit.healedValue === "string") next.promo_type = audit.healedValue;
  }

  const familyIssues = issueForValue(offer.product_family_key);
  if (familyIssues.length > 0) {
    const audit = finalize("product_family_key", inferFamilyKey(next, options, familyIssues)!, healedAt);
    fields.product_family_key = audit;
    if (!audit.failClosed && typeof audit.healedValue === "string") next.product_family_key = audit.healedValue;
  }

  next.editorial_source_metadata = {
    ...(offer.editorial_source_metadata ?? {}),
    ...Object.fromEntries(Object.entries(fields).map(([key, audit]) => [key, fieldMeta(audit as FieldHealingAudit)])),
  };

  const audit: RuntimeHealingAudit = {
    version: RUNTIME_SELF_HEALING_VERSION,
    healedAt,
    fields,
    debt: {
      brokenFieldCount: Object.keys(fields).length,
      lowConfidenceFieldCount: Object.values(fields).filter((field) => field?.confidenceBand === "low").length,
      adminQueueRequired: Object.values(fields).some((field) => field?.allowedUses.includes("admin_queue")),
      retailerId: offer.store_id == null ? null : String(offer.store_id),
      importBatchId: offer.import_id ?? null,
    },
    performance: {
      historicalCandidatesScanned: Math.min(options.historicalMemory?.length ?? 0, 40),
      siblingCandidatesScanned: Math.min(options.siblingOffers?.length ?? 0, 80),
      bounded: (options.historicalMemory?.length ?? 0) <= 5000,
    },
    truthLayerWrite: "none",
  };

  if (bod98Audit && Object.keys(fields).length > 0) {
    for (const fname of Object.keys(fields) as HealedFieldName[]) {
      const fa = fields[fname];
      if (!fa) continue;
      appendInferenceAuditEventNdjson(
        createInferenceAuditEvent({
          entityType: bod98Audit.entityType,
          entityId: `${bod98Audit.entityId}:healing:${fname}`,
          fieldName: fname,
          valueKind: "inferred",
          confidence: fa.confidence,
          reason: fa.evidence.join("|").slice(0, 2000),
          pipelineVersion: RUNTIME_SELF_HEALING_VERSION,
          modelVersion: null,
          promptVersion: null,
          source: "rules:runtime_self_healing",
          invocation: "rules",
        }),
      );
    }
  }

  return Object.assign(next, { runtime_self_healing: audit });
}

export function applyRuntimeSelfHealingBatch<T extends OfferRow>(
  offers: T[],
  options: RuntimeHealingOptions = {},
): Array<T & { runtime_self_healing: RuntimeHealingAudit }> {
  return offers.map((offer) =>
    applyRuntimeSelfHealing(offer, {
      ...options,
      siblingOffers: options.siblingOffers ?? offers.filter((candidateOffer) => candidateOffer.id !== offer.id),
    }),
  );
}

export function summarizeSelfHealingDebt(offers: Array<{ runtime_self_healing?: RuntimeHealingAudit; store_id?: string | number | null; import_id?: string | number | null }>) {
  const healed = offers.filter((offer) => (offer.runtime_self_healing?.debt.brokenFieldCount ?? 0) > 0);
  const confidenceHistogram = { high: 0, medium: 0, low: 0 };
  const retailerCounts = new Map<string, number>();
  const batchCounts = new Map<string, number>();
  for (const offer of healed) {
    for (const field of Object.values(offer.runtime_self_healing?.fields ?? {})) {
      if (field) confidenceHistogram[field.confidenceBand] += 1;
    }
    const retailer = String(offer.store_id ?? offer.runtime_self_healing?.debt.retailerId ?? "unknown");
    retailerCounts.set(retailer, (retailerCounts.get(retailer) ?? 0) + 1);
    const batch = String(offer.import_id ?? offer.runtime_self_healing?.debt.importBatchId ?? "unknown");
    batchCounts.set(batch, (batchCounts.get(batch) ?? 0) + 1);
  }
  return {
    healedProducts: healed.length,
    healedPercent: offers.length === 0 ? 0 : Math.round((healed.length / offers.length) * 10000) / 100,
    confidenceHistogram,
    topBrokenRetailers: [...retailerCounts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5),
    topFailingImportBatches: [...batchCounts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5),
    approvalQueueCount: healed.filter((offer) => offer.runtime_self_healing?.debt.adminQueueRequired).length,
  };
}

export function resolveWatchlistContinuityKey(offer: Pick<OfferRow, "id" | "product_family_key" | "normalized_name" | "extracted_name" | "brand">): string {
  const family = trimToNull(offer.product_family_key);
  if (family) return `family:${family}`;
  return `name:${normalizeProductNameForMatch([offer.brand, offer.normalized_name ?? offer.extracted_name].filter(Boolean).join(" ")) || String(offer.id)}`;
}
