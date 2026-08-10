import type { OfferRow } from "@/lib/offerDisplay";
import { parsePrice } from "@/lib/parsePrice";

export const PRICE_ANOMALY_DETECTOR_VERSION = "bod45-price-anomaly-v1";

export type PriceAnomalySeverity = "none" | "info" | "warning" | "hard_suspect" | "critical";
export type PriceAnomalyType =
  | "none"
  | "absolute_price_outlier"
  | "unit_price_outlier"
  | "logical_price_conflict"
  | "unrealistic_discount"
  | "ocr_decimal_shift"
  | "invalid_nonpositive_price"
  | "inferred_price_outlier";

export type PriceAnomalyRuleHit = {
  rule: PriceAnomalyType;
  severity: Exclude<PriceAnomalySeverity, "none">;
  message: string;
  sourceFields: string[];
  observed: Record<string, unknown>;
  baseline?: Record<string, unknown>;
};

export type PriceAnomalyDecision = {
  flag: boolean;
  type: PriceAnomalyType;
  severity: PriceAnomalySeverity;
  publicBlocked: boolean;
  reviewStatus: "none" | "needs_review" | "admin_approved" | "admin_corrected";
  detectorVersion: string;
  detectedAt: string;
  ruleHits: PriceAnomalyRuleHit[];
  safePriceTotal: number | null;
  correctedPriceTotal: number | null;
  rankPenalty: number;
};

type Bounds = {
  min: number;
  max: number;
  unitMin: number;
  unitMax: number;
};

const CATEGORY_BOUNDS: Array<{ pattern: RegExp; bounds: Bounds }> = [
  { pattern: /jogurt|tvaroh|mlec|ml[eé]c|syr|eidam|maslo|máslo/i, bounds: { min: 5, max: 450, unitMin: 8, unitMax: 700 } },
  { pattern: /maso|ryb|kure|kuř|hovez|hověz/i, bounds: { min: 15, max: 1800, unitMin: 40, unitMax: 900 } },
  { pattern: /droger|prasek|prášek|gel|kapsle/i, bounds: { min: 10, max: 1500, unitMin: 1, unitMax: 2500 } },
  { pattern: /alkohol|rum|vodka|whisky/i, bounds: { min: 40, max: 2500, unitMin: 40, unitMax: 4000 } },
];

const DEFAULT_BOUNDS: Bounds = { min: 1, max: 1200, unitMin: 1, unitMax: 1500 };

function text(value: unknown): string {
  return String(value ?? "").trim();
}

function boolValue(value: unknown): boolean {
  if (value === true) return true;
  if (typeof value === "string") return ["true", "t", "1", "yes"].includes(value.toLowerCase());
  return false;
}

function categoryText(offer: OfferRow): string {
  return [offer.subcategory, offer.category, offer.normalized_name, offer.extracted_name]
    .filter(Boolean)
    .join(" ");
}

function boundsForOffer(offer: OfferRow): Bounds {
  const corpus = categoryText(offer);
  return CATEGORY_BOUNDS.find((entry) => entry.pattern.test(corpus))?.bounds ?? DEFAULT_BOUNDS;
}

function severityRank(severity: PriceAnomalySeverity): number {
  switch (severity) {
    case "critical":
      return 4;
    case "hard_suspect":
      return 3;
    case "warning":
      return 2;
    case "info":
      return 1;
    default:
      return 0;
  }
}

function maxSeverity(hits: PriceAnomalyRuleHit[]): PriceAnomalySeverity {
  return hits.reduce<PriceAnomalySeverity>((max, hit) => {
    return severityRank(hit.severity) > severityRank(max) ? hit.severity : max;
  }, "none");
}

function firstMainType(hits: PriceAnomalyRuleHit[]): PriceAnomalyType {
  return [...hits].sort((a, b) => severityRank(b.severity) - severityRank(a.severity))[0]?.rule ?? "none";
}

function maybeDecimalShift(price: number, bounds: Bounds): number | null {
  for (const divisor of [100, 10]) {
    const shifted = price / divisor;
    if (shifted >= bounds.min && shifted <= bounds.max) return shifted;
  }
  return null;
}

function unitPriceValue(offer: OfferRow, total: number | null): number | null {
  const explicit = parsePrice(offer.unit_price_value);
  if (explicit != null) return explicit;
  const qty = parsePrice(offer.unit_base_qty ?? offer.pack_unit_qty);
  const unit = text(offer.unit_base ?? offer.pack_unit).toLowerCase();
  if (total == null || qty == null || qty <= 0) return null;
  if (unit === "g") return (total / qty) * 1000;
  if (unit === "kg") return total / qty;
  if (unit === "ml") return (total / qty) * 1000;
  if (unit === "l") return total / qty;
  return null;
}

function rawNumeric(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string" && value.trim()) {
    const parsed = Number(value.trim().replace(/\s/g, "").replace(",", "."));
    return Number.isFinite(parsed) ? parsed : null;
  }
  return null;
}

function isAdminApproved(offer: OfferRow): boolean {
  const status = text(offer.price_review_status).toLowerCase();
  return status === "admin_approved";
}

export function detectPriceAnomaly(
  offer: OfferRow,
  options: { detectedAt?: string } = {},
): PriceAnomalyDecision {
  const detectedAt = options.detectedAt ?? new Date().toISOString();
  if (isAdminApproved(offer)) {
    const total = parsePrice(offer.price_total);
    return {
      flag: false,
      type: "none",
      severity: "none",
      publicBlocked: false,
      reviewStatus: "admin_approved",
      detectorVersion: PRICE_ANOMALY_DETECTOR_VERSION,
      detectedAt,
      ruleHits: [],
      safePriceTotal: total,
      correctedPriceTotal: null,
      rankPenalty: 0,
    };
  }

  const bounds = boundsForOffer(offer);
  const total = parsePrice(offer.price_total);
  const rawTotal = rawNumeric(offer.price_total);
  const standard = parsePrice(offer.price_standard);
  const afterSale = parsePrice(offer.price_after_sale);
  const loyalty = parsePrice(offer.price_with_loyalty_card);
  const unitPrice = unitPriceValue(offer, total);
  const hits: PriceAnomalyRuleHit[] = [];
  const inferred = text(offer.price_total_type).toLowerCase() === "inferred" ||
    offer.editorial_source_metadata?.price_total?.source === "inferred";

  if (total == null || (rawTotal != null && rawTotal <= 0) || total === 0) {
    hits.push({
      rule: "invalid_nonpositive_price",
      severity: rawTotal != null && rawTotal <= 0 ? "critical" : "warning",
      message: "Missing, zero or negative public price",
      sourceFields: ["price_total"],
      observed: { price_total: offer.price_total },
    });
  } else {
    if (total > bounds.max) {
      const shifted = maybeDecimalShift(total, bounds);
      hits.push({
        rule: shifted != null ? "ocr_decimal_shift" : "absolute_price_outlier",
        severity: shifted != null ? "hard_suspect" : "warning",
        message: shifted != null ? "Likely OCR decimal shift" : "Absolute price outside category range",
        sourceFields: ["price_total", "category", "subcategory"],
        observed: { price_total: total, possible_shifted_price: shifted },
        baseline: bounds,
      });
    }
    if (total < bounds.min) {
      hits.push({
        rule: "absolute_price_outlier",
        severity: "hard_suspect",
        message: "Price below category minimum",
        sourceFields: ["price_total", "category", "subcategory"],
        observed: { price_total: total },
        baseline: bounds,
      });
    }
  }

  if (unitPrice != null && (unitPrice < bounds.unitMin || unitPrice > bounds.unitMax)) {
    hits.push({
      rule: "unit_price_outlier",
      severity: unitPrice < bounds.unitMin * 0.5 || unitPrice > bounds.unitMax * 2 ? "hard_suspect" : "warning",
      message: "Derived or supplied unit price outside product context",
      sourceFields: ["unit_price_value", "unit_price_unit", "pack_unit_qty", "unit_base_qty", "price_total"],
      observed: { unit_price_value: unitPrice, unit_price_unit: offer.unit_price_unit },
      baseline: { unitMin: bounds.unitMin, unitMax: bounds.unitMax },
    });
  }

  if (standard != null && total != null && standard < total) {
    hits.push({
      rule: "logical_price_conflict",
      severity: "warning",
      message: "Regular/original price is lower than current price",
      sourceFields: ["price_standard", "price_total"],
      observed: { price_standard: standard, price_total: total },
    });
  }

  if (loyalty != null && total != null && loyalty > total) {
    hits.push({
      rule: "logical_price_conflict",
      severity: "hard_suspect",
      message: "Card/member price is higher than regular current price",
      sourceFields: ["price_with_loyalty_card", "price_total", "has_loyalty_card_price"],
      observed: { price_with_loyalty_card: loyalty, price_total: total },
    });
  }

  const effective = afterSale != null && total != null && afterSale < total ? afterSale : total;
  const reference = standard ?? (afterSale != null && total != null && total > afterSale ? total : null);
  if (reference != null && effective != null && reference > effective) {
    const discount = (reference - effective) / reference;
    if (discount > 0.9) {
      hits.push({
        rule: "unrealistic_discount",
        severity: "hard_suspect",
        message: "Unrealistic discount ratio",
        sourceFields: ["price_standard", "price_after_sale", "price_total"],
        observed: { reference, effective, discount },
      });
    }
  }

  if (inferred && hits.length > 0) {
    hits.push({
      rule: "inferred_price_outlier",
      severity: "hard_suspect",
      message: "AI/inferred price triggered guardrails",
      sourceFields: ["price_total_type", "editorial_source_metadata.price_total"],
      observed: { price_total_type: offer.price_total_type },
    });
  }

  const correctedTotal = parsePrice(offer.price_corrected_total);
  if (correctedTotal != null && correctedTotal > 0) {
    const storedBlocked = boolValue(offer.price_public_blocked);
    const severity = maxSeverity(hits);
    const flag = hits.length > 0 || storedBlocked;
    return {
      flag,
      type: firstMainType(hits) || "none",
      severity: severity !== "none" ? severity : "none",
      publicBlocked: storedBlocked,
      reviewStatus: "admin_corrected",
      detectorVersion: PRICE_ANOMALY_DETECTOR_VERSION,
      detectedAt,
      ruleHits: hits,
      safePriceTotal: correctedTotal,
      correctedPriceTotal: correctedTotal,
      rankPenalty: storedBlocked ? 180 : severity === "warning" ? 40 : 0,
    };
  }

  const storedBlocked = boolValue(offer.price_public_blocked);
  const severity = maxSeverity(hits);
  const flag = hits.length > 0 || storedBlocked;
  // DB flag alone must not hide all catalog prices — block display only on detector severity.
  const publicBlocked = severityRank(severity) >= severityRank("hard_suspect");

  return {
    flag,
    type: firstMainType(hits) || "none",
    severity: severity !== "none" ? severity : "none",
    publicBlocked,
    reviewStatus: flag ? "needs_review" : "none",
    detectorVersion: PRICE_ANOMALY_DETECTOR_VERSION,
    detectedAt,
    ruleHits: hits,
    safePriceTotal: publicBlocked ? null : total,
    correctedPriceTotal: null,
    rankPenalty: publicBlocked ? 180 : severity === "warning" ? 40 : 0,
  };
}

export function isPricePublicBlocked(offer: OfferRow): boolean {
  return detectPriceAnomaly(offer).publicBlocked;
}
