import { createInferenceAuditEvent } from "@/lib/bod98AiInferenceAuditTrail";
import { appendInferenceAuditEventNdjson } from "@/lib/bod98InferenceAuditAppendOnly";

export const PRICE_INFERENCE_VERSION = "price_inference_v1";

type InferenceType =
  | "discount_percent_to_original_price"
  | "sale_pair_to_original_price"
  | "promo_card_price_to_member_price"
  | "multipack_2_plus_1_effective_unit_price";

export type PriceInferenceProvenance = {
  inference_used: true;
  inference_type: InferenceType;
  source_fields_used: string[];
  formula_or_rule_id: string;
  confidence: number;
  computed_at: string;
  computed_by_version: string;
};

export type InferredPriceField = {
  value: number;
  provenance: PriceInferenceProvenance;
};

export type PriceInferenceResult = {
  originalPrice: InferredPriceField | null;
  memberPrice: InferredPriceField | null;
  effectiveUnitPrice: InferredPriceField | null;
  warnings: string[];
};

/** Volitelný auditní cíl — při výskytu dopočtených polí zapíše BOD98 NDJSON záznamy. */
export type PriceInferenceAuditTarget = {
  entityType: string;
  entityId: string;
};

type PriceInferenceInput = {
  currentPrice: number | null;
  originalPrice: number | null;
  memberPrice: number | null;
  unitPriceValue: number | null;
  packUnit: string | null;
  packUnitQuantity: number | null;
  promoText: string | null;
  discountPercent: number | null;
  priceAfterSale: number | null;
  priceTotal: number | null;
};

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

function toFinite(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string") {
    const normalized = value.trim().replace(/\s/g, "").replace(",", ".");
    if (!normalized) return null;
    const parsed = Number(normalized);
    return Number.isFinite(parsed) ? parsed : null;
  }
  return null;
}

function normalizeText(value: string | null | undefined): string {
  if (!value) return "";
  return value.trim().toLowerCase();
}

function parseDiscountPercentFromText(text: string): number | null {
  const match = text.match(/(?:-|sleva\s*)?(\d{1,2}(?:[.,]\d+)?)\s*%/i);
  if (!match) return null;
  const parsed = toFinite(match[1]);
  if (parsed == null) return null;
  return parsed;
}

function parseCardPriceFromText(text: string): number | null {
  const cardPattern =
    /(?:s\s*kartou|cena\s*s\s*kartou|clubcard|member\s*price)\D{0,12}(\d+(?:[.,]\d{1,2})?)/i;
  const match = text.match(cardPattern);
  if (!match) return null;
  return toFinite(match[1]);
}

function parseTwoPlusOne(text: string): { buy: number; pay: number } | null {
  const simple = text.match(/(\d+)\s*\+\s*(\d+)/);
  if (simple) {
    const buy = Number(simple[1]);
    const free = Number(simple[2]);
    if (Number.isFinite(buy) && Number.isFinite(free) && buy > 0 && free > 0) {
      return { buy: buy + free, pay: buy };
    }
  }
  const buyPay = text.match(/kup\s*(\d+)\D{0,20}zapla(?:t|ť)\s*(\d+)/i);
  if (!buyPay) return null;
  const buy = Number(buyPay[1]);
  const pay = Number(buyPay[2]);
  if (!Number.isFinite(buy) || !Number.isFinite(pay) || buy <= 0 || pay <= 0 || pay > buy) {
    return null;
  }
  return { buy, pay };
}

function toBaseUnitQuantity(packUnit: string | null, packQty: number | null): number | null {
  if (!packUnit || packQty == null || packQty <= 0) return null;
  const normalized = packUnit.trim().toLowerCase();
  if (normalized === "g") return packQty / 1000;
  if (normalized === "kg") return packQty;
  if (normalized === "ml") return packQty / 1000;
  if (normalized === "l") return packQty;
  return null;
}

function makeProvenance(params: {
  inferenceType: InferenceType;
  sourceFieldsUsed: string[];
  formulaOrRuleId: string;
  confidence: number;
}): PriceInferenceProvenance {
  return {
    inference_used: true,
    inference_type: params.inferenceType,
    source_fields_used: params.sourceFieldsUsed,
    formula_or_rule_id: params.formulaOrRuleId,
    confidence: params.confidence,
    computed_at: new Date().toISOString(),
    computed_by_version: PRICE_INFERENCE_VERSION,
  };
}

function isReasonableOriginalPrice(original: number, current: number): boolean {
  if (current <= 0 || original <= 0) return false;
  if (original < current) return false;
  const ratio = original / current;
  return ratio < 10;
}

export function inferMissingPriceFields(
  input: PriceInferenceInput,
  auditTarget?: PriceInferenceAuditTarget | null,
): PriceInferenceResult {
  const warnings: string[] = [];
  const result: PriceInferenceResult = {
    originalPrice: null,
    memberPrice: null,
    effectiveUnitPrice: null,
    warnings,
  };

  const promoText = normalizeText(input.promoText);
  const explicitDiscount = input.discountPercent;
  const discountFromText = parseDiscountPercentFromText(promoText);
  const discountPercent = explicitDiscount ?? discountFromText;

  if (input.originalPrice == null && input.currentPrice != null && discountPercent != null) {
    if (discountPercent <= 0 || discountPercent >= 100) {
      warnings.push("discount_percent_out_of_range");
    } else {
      const original = round2(input.currentPrice / (1 - discountPercent / 100));
      if (isReasonableOriginalPrice(original, input.currentPrice)) {
        result.originalPrice = {
          value: original,
          provenance: makeProvenance({
            inferenceType: "discount_percent_to_original_price",
            sourceFieldsUsed:
              explicitDiscount != null
                ? ["current_price", "discount_percent"]
                : ["current_price", "promo_text"],
            formulaOrRuleId: "ORIGINAL_FROM_DISCOUNT_PERCENT_V1",
            confidence: explicitDiscount != null ? 0.9 : 0.78,
          }),
        };
      } else {
        warnings.push("guardrail_original_price_invalid");
      }
    }
  }

  if (
    result.originalPrice == null &&
    input.originalPrice == null &&
    input.priceAfterSale != null &&
    input.priceTotal != null &&
    input.priceAfterSale > 0 &&
    input.priceTotal > 0 &&
    input.priceAfterSale < input.priceTotal
  ) {
    result.originalPrice = {
      value: round2(input.priceTotal),
      provenance: makeProvenance({
        inferenceType: "sale_pair_to_original_price",
        sourceFieldsUsed: ["price_total", "price_after_sale"],
        formulaOrRuleId: "ORIGINAL_FROM_SALE_PAIR_V1",
        confidence: 0.84,
      }),
    };
  }

  if (input.memberPrice == null) {
    const parsedMember = parseCardPriceFromText(promoText);
    if (parsedMember != null && parsedMember > 0) {
      const reference = input.currentPrice ?? input.priceTotal;
      if (reference != null && parsedMember > reference) {
        warnings.push("guardrail_member_price_higher_than_regular");
      } else {
        result.memberPrice = {
          value: round2(parsedMember),
          provenance: makeProvenance({
            inferenceType: "promo_card_price_to_member_price",
            sourceFieldsUsed: ["promo_text"],
            formulaOrRuleId: "MEMBER_PRICE_FROM_PROMO_TEXT_V1",
            confidence: 0.7,
          }),
        };
      }
    }
  }

  if (promoText) {
    const twoPlusOne = parseTwoPlusOne(promoText);
    if (twoPlusOne) {
      let effectiveUnit: number | null = null;
      if (input.unitPriceValue != null && input.unitPriceValue > 0) {
        effectiveUnit = round2((input.unitPriceValue * twoPlusOne.pay) / twoPlusOne.buy);
      } else if (input.currentPrice != null && input.currentPrice > 0) {
        const baseQty = toBaseUnitQuantity(input.packUnit, input.packUnitQuantity);
        if (baseQty == null || baseQty <= 0) {
          warnings.push("missing_pack_size_for_multipack_inference");
        } else {
          const effectivePerItem = (input.currentPrice * twoPlusOne.pay) / twoPlusOne.buy;
          effectiveUnit = round2(effectivePerItem / baseQty);
        }
      }
      if (effectiveUnit != null) {
        if (effectiveUnit <= 0 || effectiveUnit > 100000) {
          warnings.push("guardrail_unit_price_invalid");
        } else {
          result.effectiveUnitPrice = {
            value: effectiveUnit,
            provenance: makeProvenance({
              inferenceType: "multipack_2_plus_1_effective_unit_price",
              sourceFieldsUsed:
                input.unitPriceValue != null
                  ? ["unit_price_value", "promo_text"]
                  : ["current_price", "promo_text", "pack_unit", "pack_unit_quantity"],
              formulaOrRuleId: "EFFECTIVE_UNIT_PRICE_FROM_2_PLUS_1_V1",
              confidence: 0.73,
            }),
          };
        }
      }
    }
  }

  if (
    input.originalPrice != null &&
    input.currentPrice != null &&
    input.originalPrice < input.currentPrice
  ) {
    warnings.push("explicit_price_conflict_original_lower_than_current");
  }

  if (auditTarget) {
    const emit = (fieldName: string, inferred: InferredPriceField | null) => {
      if (!inferred) return;
      appendInferenceAuditEventNdjson(
        createInferenceAuditEvent({
          entityType: auditTarget.entityType,
          entityId: auditTarget.entityId,
          fieldName,
          valueKind: "calculated",
          confidence: inferred.provenance.confidence,
          reason: inferred.provenance.formula_or_rule_id,
          pipelineVersion: PRICE_INFERENCE_VERSION,
          modelVersion: null,
          promptVersion: null,
          source: "rules:price_inference",
          invocation: "rules",
        }),
      );
    };
    emit("original_price", result.originalPrice);
    emit("member_price", result.memberPrice);
    emit("effective_unit_price", result.effectiveUnitPrice);
  }

  return result;
}

export function parseInferenceNumber(value: unknown): number | null {
  return toFinite(value);
}
