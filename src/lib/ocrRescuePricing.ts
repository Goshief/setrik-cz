import { evaluateOfferInvariants, type InvariantDecision } from "@/lib/absurdInferenceGuardrails";
import { resolveConfidenceDecision, type ConfidenceDecision } from "@/lib/confidenceGovernance";
import type { ApprovedPatternMemory, PatternSourceCase } from "@/lib/humanApprovedMemory";
import { matchApprovedPattern } from "@/lib/humanApprovedMemory";
import type { OfferRow } from "@/lib/offerDisplay";
import { createInferenceAuditEvent, type InferenceAuditValueKind } from "@/lib/bod98AiInferenceAuditTrail";
import { appendInferenceAuditEventNdjson } from "@/lib/bod98InferenceAuditAppendOnly";
import { parseInferenceNumber } from "@/lib/priceInference";

export const OCR_RESCUE_PRICING_VERSION = "bod59-ocr-rescue-pricing-v1";

export type OcrBlockKind = "price" | "discount" | "card_label" | "bundle" | "date" | "product_name" | "legal" | "noise";
export type RescueActivationReason = "primary_price_missing" | "primary_promo_inconsistent" | "import_confidence_low" | "explicit_ocr_rescue_mode";
export type RescueUsage = "ui" | "ranking" | "watchlist" | "planner" | "export" | "admin_queue";

export type OcrBox = {
  x: number;
  y: number;
  width: number;
  height: number;
  page: number;
};

export type OcrBlock = {
  id: string;
  text: string;
  box: OcrBox;
  confidence: number;
  fontSize?: number | null;
  imageTileId?: string | null;
  productFamilyHint?: string | null;
};

export type ProductCardRegion = {
  id: string;
  box: OcrBox;
  retailerId: string;
  productFamilyKey?: string | null;
  imageTileId?: string | null;
};

export type RetailerOcrTemplate = {
  id: string;
  retailerId: string;
  version: string;
  active: boolean;
  confidence: number;
  validFrom: string;
  validTo?: string | null;
  priceZone?: Partial<OcrBox> | null;
  discountZone?: Partial<OcrBox> | null;
  cardLabelPhrases: string[];
  staleMismatchRate?: number;
};

export type OcrRescueInput = {
  offer: OfferRow;
  blocks: OcrBlock[];
  regions: ProductCardRegion[];
  templates: RetailerOcrTemplate[];
  memoryPatterns?: ApprovedPatternMemory[];
  historicalSameProduct?: Array<{ productFamilyKey: string; priceTotal: number; promoType?: string | null; observedAt: string; layoutVersion?: string | null }>;
  explicitRescueMode?: boolean;
  importConfidence?: number | null;
  nowIso?: string;
};

export type RescuedPricing = {
  priceTotal: number;
  priceStandard: number | null;
  priceWithLoyaltyCard: number | null;
  hasLoyaltyCardPrice: boolean;
  promoType: "sale_price" | "loyalty_card" | "flyer" | "standard_offer";
  discountPercent: number | null;
  validTo: string | null;
};

export type OcrPairingCandidate = {
  regionId: string;
  priceBlock: OcrBlock;
  blocks: OcrBlock[];
  rejectedAlternatives: Array<{ blockId: string; reason: string; text: string }>;
  geometryScore: number;
  semanticScore: number;
  productScore: number;
  templateScore: number;
};

export type OcrRescueDecision = {
  activated: boolean;
  activationReasons: RescueActivationReason[];
  rescued: boolean;
  pricing: RescuedPricing | null;
  confidence: ConfidenceDecision;
  invariant: InvariantDecision | null;
  candidate: OcrPairingCandidate | null;
  rejectedAlternatives: Array<{ blockId: string; reason: string; text: string }>;
  downstream: {
    allowedUses: RescueUsage[];
    watchlistAlertAllowed: boolean;
    plannerAllowed: boolean;
    truthLayerWrite: "none";
  };
  adminDebug: {
    rawBlockIds: string[];
    pairedBlockIds: string[];
    sourcePage: number | null;
    sourceImageTileId: string | null;
    pairingLogic: string[];
    templateId: string | null;
    memoryPatternId: string | null;
  };
  audit: {
    version: string;
    checkedAt: string;
    scannedBlocks: number;
    scannedRegions: number;
    bounded: boolean;
    reranOcrOnRequestPath: false;
    importDebtHidden: false;
  };
};

export type OcrDriftSnapshot = {
  retailerId: string;
  templateVersion: string;
  sampleCount: number;
  mismatchRate: number;
  confidenceCollapse: boolean;
  alert: "none" | "retailer_redesign_suspected" | "ocr_pairing_regression";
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

function numeric(value: unknown): number | null {
  return parseInferenceNumber(value);
}

function center(box: OcrBox) {
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
}

function contains(region: ProductCardRegion, block: OcrBlock): boolean {
  const c = center(block.box);
  return block.box.page === region.box.page &&
    c.x >= region.box.x &&
    c.x <= region.box.x + region.box.width &&
    c.y >= region.box.y &&
    c.y <= region.box.y + region.box.height;
}

function distanceScore(a: OcrBox, b: OcrBox): number {
  const ac = center(a);
  const bc = center(b);
  const distance = Math.hypot(ac.x - bc.x, ac.y - bc.y);
  return Number(Math.max(0, 1 - distance / 520).toFixed(3));
}

function overlapScore(region: ProductCardRegion, block: OcrBlock): number {
  if (!contains(region, block)) return 0;
  const c = center(block.box);
  const rx = region.box.x + region.box.width / 2;
  const ry = region.box.y + region.box.height / 2;
  const normalizedDistance = Math.hypot((c.x - rx) / region.box.width, (c.y - ry) / region.box.height);
  return Number(Math.max(0.35, 1 - normalizedDistance).toFixed(3));
}

function classifyBlock(block: OcrBlock, template?: RetailerOcrTemplate | null): OcrBlockKind {
  const value = norm(block.text);
  if (!value) return "noise";
  if (/^\d{1,2}$/.test(value)) return "noise";
  if (value.includes("strana") || value.includes("nabidka plati") || value.includes("ilustracni")) return "legal";
  if (/^\d{1,2}[.,]\d{1,2}$/.test(value) || /^\d{2,4}$/.test(value)) return "price";
  if (/(?:-|sleva\s*)\d{1,2}\s*%/.test(value)) return "discount";
  if ((template?.cardLabelPhrases ?? ["s kartou", "clubcard", "member"]).some((phrase) => value.includes(norm(phrase)))) return "card_label";
  if (/\d+\s*\+\s*\d+/.test(value) || value.includes("zdarma")) return "bundle";
  if (/\d{1,2}\.\s*\d{1,2}\./.test(value)) return "date";
  if (value.length >= 4 && /[a-z]/.test(value)) return "product_name";
  return "noise";
}

function parsePriceText(value: string): number | null {
  const raw = text(value).replace(/\s/g, "");
  const decimal = raw.match(/^(\d{1,3})[,.](\d{1,2})$/);
  if (decimal) return Number(`${decimal[1]}.${decimal[2].padEnd(2, "0")}`);
  const compact = raw.match(/^(\d{3,4})$/);
  if (compact) {
    const n = Number(compact[1]);
    if (n >= 1000) return Number((n / 100).toFixed(2));
  }
  return numeric(raw);
}

function parseDiscount(value: string): number | null {
  const match = norm(value).match(/(?:-|sleva\s*)?(\d{1,2})\s*%/);
  if (!match) return null;
  const parsed = Number(match[1]);
  return Number.isFinite(parsed) && parsed > 0 && parsed < 90 ? parsed : null;
}

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

function primaryPriceValid(offer: OfferRow): boolean {
  const price = numeric(offer.price_total);
  if (price == null || price <= 0) return false;
  const invariant = evaluateOfferInvariants(offer, { feature: "pricing" });
  return !invariant.rejected && (offer.price_total_type == null || !["inferred", "ocr_rescue"].includes(norm(offer.price_total_type)));
}

export function getOcrRescueActivationReasons(input: Pick<OcrRescueInput, "offer" | "explicitRescueMode" | "importConfidence">): RescueActivationReason[] {
  const reasons: RescueActivationReason[] = [];
  const price = numeric(input.offer.price_total);
  if (price == null || price <= 0) reasons.push("primary_price_missing");
  const invariant = evaluateOfferInvariants(input.offer, { feature: "pricing" });
  if (invariant.rejected) reasons.push("primary_promo_inconsistent");
  if ((input.importConfidence ?? 1) < 0.68) reasons.push("import_confidence_low");
  if (input.explicitRescueMode) reasons.push("explicit_ocr_rescue_mode");
  return reasons;
}

function activeTemplate(input: OcrRescueInput): RetailerOcrTemplate | null {
  const retailerId = norm(input.offer.store_id);
  const now = new Date(input.nowIso ?? new Date().toISOString()).getTime();
  return input.templates
    .filter((template) =>
      template.active &&
      norm(template.retailerId) === retailerId &&
      new Date(template.validFrom).getTime() <= now &&
      (template.validTo == null || new Date(template.validTo).getTime() >= now),
    )
    .sort((a, b) => b.confidence - a.confidence)[0] ?? null;
}

function sourceCaseFor(region: ProductCardRegion, priceBlock: OcrBlock, template: RetailerOcrTemplate | null, offer: OfferRow): PatternSourceCase {
  return {
    id: `ocr-rescue:${offer.id}:${region.id}:${priceBlock.id}`,
    retailerId: region.retailerId,
    providerId: "ocr-rescue",
    promoPhrase: priceBlock.text,
    ocrGeometry: {
      columns: 1,
      priceNearHeadline: true,
      headlineYBucket: priceBlock.box.y < region.box.y + region.box.height / 3 ? "top" : priceBlock.box.y > region.box.y + region.box.height * 0.66 ? "bottom" : "middle",
      blockShape: `${template?.version ?? "unknown"}:${region.id}`,
    },
    skuFamilyKey: text(offer.product_family_key ?? region.productFamilyKey),
    importProviderKey: "ocr-rescue",
    unitFormat: text(offer.unit_base ?? offer.pack_unit ?? "unknown"),
    locale: "cs-CZ",
    promoType: text(offer.promo_type ?? "unknown"),
    categoryKey: text(offer.category ?? offer.subcategory ?? "unknown"),
    country: "CZ",
    templateVersion: template?.version ?? "unknown",
    observedAt: new Date().toISOString(),
  };
}

function buildCandidates(input: OcrRescueInput, template: RetailerOcrTemplate | null): OcrPairingCandidate[] {
  const blocks = input.blocks.slice(0, 300);
  const regions = input.regions.slice(0, 80);
  const kinds = new Map(blocks.map((block) => [block.id, classifyBlock(block, template)]));
  const offerFamily = norm(input.offer.product_family_key);
  const candidates: OcrPairingCandidate[] = [];

  for (const region of regions) {
    if (norm(region.retailerId) !== norm(input.offer.store_id)) continue;
    if (offerFamily && region.productFamilyKey && norm(region.productFamilyKey) !== offerFamily && region.imageTileId !== input.offer.candidate_image_key) continue;
    const inRegion = blocks.filter((block) => contains(region, block));
    const priceBlocks = inRegion.filter((block) => kinds.get(block.id) === "price" && parsePriceText(block.text) != null);
    for (const priceBlock of priceBlocks) {
      const nearby = inRegion.filter((block) => block.id !== priceBlock.id && distanceScore(priceBlock.box, block.box) >= 0.72);
      const semanticBlocks = nearby.filter((block) => ["discount", "card_label", "bundle", "date", "product_name"].includes(kinds.get(block.id) ?? "noise"));
      const rejectedAlternatives = blocks
        .filter((block) => block.id !== priceBlock.id && ["discount", "card_label", "bundle"].includes(kinds.get(block.id) ?? "noise") && !semanticBlocks.some((paired) => paired.id === block.id))
        .map((block) => ({
          blockId: block.id,
          reason: contains(region, block) ? "geometry_too_far_from_price_block" : "outside_product_card_region",
          text: block.text,
        }))
        .slice(0, 20);
      const geometryScore = Number(((overlapScore(region, priceBlock) + Math.max(0, ...semanticBlocks.map((block) => distanceScore(priceBlock.box, block.box)))) / 2).toFixed(3));
      const semanticScore = Number(Math.min(1, 0.45 + semanticBlocks.length * 0.16 + (semanticBlocks.some((block) => kinds.get(block.id) === "discount") ? 0.14 : 0)).toFixed(3));
      const productScore = Number(Math.max(
        region.productFamilyKey && offerFamily && norm(region.productFamilyKey) === offerFamily ? 0.94 : 0,
        region.imageTileId && (region.imageTileId === input.offer.candidate_image_key || region.imageTileId === input.offer.approved_image_key) ? 0.9 : 0,
        priceBlock.productFamilyHint && norm(priceBlock.productFamilyHint) === offerFamily ? 0.88 : 0,
        0.42,
      ).toFixed(3));
      const templateScore = Number(Math.max(0.2, template?.confidence ?? 0.2).toFixed(3));
      candidates.push({
        regionId: region.id,
        priceBlock,
        blocks: [priceBlock, ...semanticBlocks],
        rejectedAlternatives,
        geometryScore,
        semanticScore,
        productScore,
        templateScore,
      });
    }
  }
  return candidates.sort((a, b) =>
    (b.geometryScore + b.semanticScore + b.productScore + b.templateScore) -
    (a.geometryScore + a.semanticScore + a.productScore + a.templateScore),
  );
}

function reconstructPricing(candidate: OcrPairingCandidate): RescuedPricing | null {
  const priceTotal = parsePriceText(candidate.priceBlock.text);
  if (priceTotal == null || priceTotal <= 0) return null;
  const discount = candidate.blocks.map((block) => parseDiscount(block.text)).find((value) => value != null) ?? null;
  const hasCard = candidate.blocks.some((block) => classifyBlock(block) === "card_label");
  const hasBundle = candidate.blocks.some((block) => classifyBlock(block) === "bundle");
  const priceStandard = discount == null ? null : round2(priceTotal / (1 - discount / 100));
  const validToBlock = candidate.blocks.find((block) => classifyBlock(block) === "date");
  return {
    priceTotal: hasCard ? priceStandard ?? priceTotal : priceTotal,
    priceStandard,
    priceWithLoyaltyCard: hasCard ? priceTotal : null,
    hasLoyaltyCardPrice: hasCard,
    promoType: hasCard ? "loyalty_card" : discount != null ? "sale_price" : hasBundle ? "flyer" : "standard_offer",
    discountPercent: discount,
    validTo: validToBlock ? text(validToBlock.text) : null,
  };
}

function scoreCandidate(candidate: OcrPairingCandidate, template: RetailerOcrTemplate | null, invariant: InvariantDecision | null, memoryMatched: boolean, historicalPrior: boolean): number {
  const textQuality = Math.min(1, candidate.blocks.reduce((sum, block) => sum + Math.max(0, Math.min(1, block.confidence)), 0) / Math.max(1, candidate.blocks.length));
  const invariantStrength = invariant?.rejected ? 0 : 0.94;
  const stalePenalty = template && (template.staleMismatchRate ?? 0) >= 0.25 ? 0.22 : 0;
  const score =
    candidate.geometryScore * 0.24 +
    candidate.semanticScore * 0.16 +
    candidate.productScore * 0.18 +
    candidate.templateScore * 0.14 +
    textQuality * 0.12 +
    invariantStrength * 0.1 +
    (memoryMatched ? 0.04 : 0) +
    (historicalPrior ? 0.02 : 0) -
    stalePenalty;
  return Number(Math.max(0, Math.min(0.96, score)).toFixed(3));
}

function applyPricingToOffer(offer: OfferRow, pricing: RescuedPricing): OfferRow {
  return {
    ...offer,
    price_total: pricing.priceTotal,
    price_total_type: "inferred",
    price_standard: pricing.priceStandard,
    price_with_loyalty_card: pricing.priceWithLoyaltyCard,
    has_loyalty_card_price: pricing.hasLoyaltyCardPrice,
    promo_type: pricing.promoType,
  };
}

function downstreamFor(confidence: ConfidenceDecision): OcrRescueDecision["downstream"] {
  const allowedUses: RescueUsage[] = [];
  if (confidence.failClosed || (confidence.score ?? 0) < 0.7) allowedUses.push("admin_queue");
  else if ((confidence.score ?? 0) >= 0.88) allowedUses.push("ui", "ranking", "watchlist", "planner", "export");
  else allowedUses.push("ui", "admin_queue");
  return {
    allowedUses,
    watchlistAlertAllowed: allowedUses.includes("watchlist"),
    plannerAllowed: allowedUses.includes("planner"),
    truthLayerWrite: "none",
  };
}

function emptyDecision(input: OcrRescueInput, activationReasons: RescueActivationReason[], reasons: string[]): OcrRescueDecision {
  const nowIso = input.nowIso ?? new Date().toISOString();
  const confidence = resolveConfidenceDecision({
    feature: "pricing",
    score: null,
    nowIso,
    evidence: {
      sourceCount: 0,
      sourceChain: ["ocr_rescue_not_applied", ...reasons],
      retailerId: input.offer.store_id == null ? null : String(input.offer.store_id),
      ruleVersion: OCR_RESCUE_PRICING_VERSION,
    },
  });
  return {
    activated: activationReasons.length > 0,
    activationReasons,
    rescued: false,
    pricing: null,
    confidence,
    invariant: null,
    candidate: null,
    rejectedAlternatives: [],
    downstream: downstreamFor(confidence),
    adminDebug: {
      rawBlockIds: input.blocks.map((block) => block.id),
      pairedBlockIds: [],
      sourcePage: null,
      sourceImageTileId: null,
      pairingLogic: reasons,
      templateId: null,
      memoryPatternId: null,
    },
    audit: audit(input, nowIso),
  };
}

function audit(input: OcrRescueInput, checkedAt: string): OcrRescueDecision["audit"] {
  return {
    version: OCR_RESCUE_PRICING_VERSION,
    checkedAt,
    scannedBlocks: Math.min(input.blocks.length, 300),
    scannedRegions: Math.min(input.regions.length, 80),
    bounded: input.blocks.length <= 5000 && input.regions.length <= 500,
    reranOcrOnRequestPath: false,
    importDebtHidden: false,
  };
}

function emitOcrRescueBod98(input: OcrRescueInput, decision: OcrRescueDecision): void {
  let valueKind: InferenceAuditValueKind = "fallback";
  if (decision.rescued) valueKind = "inferred";
  else if (decision.invariant?.rejected) valueKind = "rejected";

  const confidenceScore =
    decision.confidence.score != null && Number.isFinite(decision.confidence.score)
      ? decision.confidence.score
      : 0.72;

  const reason = decision.rescued
    ? "ocr_rescue_pricing_applied"
    : decision.invariant?.rejected
      ? `invariant_rejected:${decision.invariant.violations.map((v) => v.code).join("|")}`
      : decision.activationReasons.join("|") || "ocr_rescue_inactive";

  appendInferenceAuditEventNdjson(
    createInferenceAuditEvent({
      entityType: "offer",
      entityId: String(input.offer.id),
      fieldName: "price_total",
      valueKind,
      confidence: valueKind === "inferred" ? confidenceScore : null,
      reason,
      pipelineVersion: OCR_RESCUE_PRICING_VERSION,
      modelVersion: null,
      promptVersion: null,
      source: "rules:ocr_rescue_pricing",
      invocation: "rules",
    }),
  );
}

export function rescueOcrPricing(input: OcrRescueInput): OcrRescueDecision {
  const decision = rescueOcrPricingInner(input);
  emitOcrRescueBod98(input, decision);
  return decision;
}

function rescueOcrPricingInner(input: OcrRescueInput): OcrRescueDecision {
  const nowIso = input.nowIso ?? new Date().toISOString();
  const activationReasons = getOcrRescueActivationReasons(input);
  if (activationReasons.length === 0 || primaryPriceValid(input.offer)) {
    return emptyDecision(input, activationReasons, ["primary_truth_valid_rescue_not_allowed"]);
  }
  const template = activeTemplate(input);
  const candidates = buildCandidates(input, template);
  const candidate = candidates[0] ?? null;
  if (!candidate) return emptyDecision(input, activationReasons, ["no_valid_card_pairing_candidate"]);
  const pricing = reconstructPricing(candidate);
  if (!pricing) return emptyDecision(input, activationReasons, ["pricing_reconstruction_failed"]);
  const overlayOffer = applyPricingToOffer(input.offer, pricing);
  const invariant = evaluateOfferInvariants(overlayOffer, {
    feature: "ocr_rescue",
    ocrBlockProductKeys: candidate.blocks.map((block) => block.productFamilyHint ?? input.regions.find((region) => region.id === candidate.regionId)?.productFamilyKey ?? String(input.offer.product_family_key ?? "")),
  });

  const region = input.regions.find((item) => item.id === candidate.regionId)!;
  const sourceCase = sourceCaseFor(region, candidate.priceBlock, template, input.offer);
  const memoryDecision = input.memoryPatterns?.length
    ? matchApprovedPattern({ source: sourceCase, patterns: input.memoryPatterns, nowIso, maxScan: 100 })
    : null;
  const historicalPrior = (input.historicalSameProduct ?? []).some((item) => norm(item.productFamilyKey) === norm(input.offer.product_family_key));
  const score = scoreCandidate(candidate, template, invariant, memoryDecision?.matched === true, historicalPrior);
  const confidence = resolveConfidenceDecision({
    feature: "pricing",
    score,
    nowIso,
    evidence: {
      sourceCount: candidate.blocks.length,
      sourceQuality: score,
      ocrAlignment: candidate.geometryScore,
      pricingConsistency: invariant.rejected ? 0.1 : 0.94,
      historicalMatch: historicalPrior ? 0.82 : undefined,
      sourceChain: ["ocr_blocks", "geometry_pairing", template?.id ?? "template_missing", memoryDecision?.pattern?.id ?? "memory_no_match"],
      retailerId: String(input.offer.store_id ?? ""),
      ruleVersion: OCR_RESCUE_PRICING_VERSION,
    },
  });
  const downstream = invariant.rejected ? downstreamFor(resolveConfidenceDecision({ feature: "pricing", score: 0.2, nowIso })) : downstreamFor(confidence);

  return {
    activated: true,
    activationReasons,
    rescued: !invariant.rejected && !confidence.failClosed,
    pricing: !invariant.rejected ? pricing : null,
    confidence,
    invariant,
    candidate,
    rejectedAlternatives: candidate.rejectedAlternatives,
    downstream,
    adminDebug: {
      rawBlockIds: input.blocks.map((block) => block.id),
      pairedBlockIds: candidate.blocks.map((block) => block.id),
      sourcePage: candidate.priceBlock.box.page,
      sourceImageTileId: region.imageTileId ?? null,
      pairingLogic: [
        `region:${candidate.regionId}`,
        `geometry:${candidate.geometryScore}`,
        `semantic:${candidate.semanticScore}`,
        `product:${candidate.productScore}`,
        `template:${candidate.templateScore}`,
      ],
      templateId: template?.id ?? null,
      memoryPatternId: memoryDecision?.pattern?.id ?? null,
    },
    audit: audit(input, nowIso),
  };
}

export function applyOcrRescueOverlay<T extends OfferRow>(offer: T, decision: OcrRescueDecision): T {
  if (!decision.rescued || !decision.pricing) return offer;
  const next = applyPricingToOffer(offer, decision.pricing) as T;
  next.editorial_source_metadata = {
    ...(offer.editorial_source_metadata ?? {}),
    price_total: {
      source: "inferred",
      confidence: decision.confidence.score ?? 0,
      updated_at: decision.audit.checkedAt,
      pipeline_version: decision.audit.version,
      value: decision.pricing.priceTotal,
      inference_used: true,
      inference_type: "ocr_rescue_pricing",
      source_fields_used: decision.adminDebug.pairedBlockIds,
      formula_or_rule_id: decision.adminDebug.pairingLogic.join("|"),
      computed_at: decision.audit.checkedAt,
      computed_by_version: decision.audit.version,
    },
  };
  return next;
}

export function detectOcrRescueDrift(decisions: OcrRescueDecision[]): OcrDriftSnapshot[] {
  const groups = new Map<string, OcrRescueDecision[]>();
  for (const decision of decisions) {
    const retailer = String(decision.invariant?.audit.retailerId ?? decision.confidence.provenance.retailerId ?? "unknown");
    const template = decision.adminDebug.templateId ?? "template_unknown";
    const key = `${retailer}|${template}`;
    const list = groups.get(key) ?? [];
    list.push(decision);
    groups.set(key, list);
  }
  return [...groups.entries()].map(([key, items]) => {
    const [retailerId, templateVersion] = key.split("|");
    const mismatchRate = items.filter((item) => !item.rescued || item.invariant?.rejected || (item.confidence.score ?? 0) < 0.7).length / items.length;
    const avgConfidence = items.reduce((sum, item) => sum + (item.confidence.score ?? 0), 0) / Math.max(1, items.length);
    const confidenceCollapse = items.length >= 5 && avgConfidence < 0.62;
    return {
      retailerId: retailerId ?? "unknown",
      templateVersion: templateVersion ?? "template_unknown",
      sampleCount: items.length,
      mismatchRate: Number(mismatchRate.toFixed(3)),
      confidenceCollapse,
      alert:
        items.length >= 5 && mismatchRate >= 0.4
          ? "retailer_redesign_suspected"
          : confidenceCollapse
            ? "ocr_pairing_regression"
            : "none",
    };
  });
}
