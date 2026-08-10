import { createInferenceAuditEvent } from "@/lib/bod98AiInferenceAuditTrail";
import { appendInferenceAuditEventNdjson } from "@/lib/bod98InferenceAuditAppendOnly";

const TITLE_NORMALIZATION_VERSION = "title_normalization_v1";

type TitleInferenceType = "rules_ocr_promo_cleanup";

export type ProductTitleNormalizationResult = {
  rawTitle: string | null;
  canonicalTitle: string | null;
  shouldApplyCanonical: boolean;
  confidence: number;
  method: TitleInferenceType;
  ruleVersion: string;
  removedPromoTokens: string[];
  reasonCodes: string[];
  searchAliasTokens: string[];
  provenance: {
    inference_used: true;
    inference_type: TitleInferenceType;
    source_fields_used: string[];
    formula_or_rule_id: string;
    confidence: number;
    computed_at: string;
    computed_by_version: string;
  };
};

const PROMO_PATTERNS: Array<{ token: string; pattern: RegExp }> = [
  { token: "AKCE", pattern: /\bakce\b/gi },
  { token: "TOP_CENA", pattern: /\btop\s*cena\b/gi },
  { token: "SUPER_CENA", pattern: /\bsuper\s*cena\b/gi },
  { token: "NOVINKA", pattern: /\bnovinka\b/gi },
  { token: "S_KARTOU", pattern: /\bs\s*kartou\b/gi },
  { token: "MULTIPACK_PROMO", pattern: /\b\d+\s*\+\s*\d+\b/gi },
];

const OCR_REPLACEMENTS: Array<{ pattern: RegExp; replacement: string; reason: string }> = [
  { pattern: /\bjog\b/gi, replacement: "jogurt", reason: "expand_jog_to_jogurt" },
  { pattern: /\beidm\b/gi, replacement: "eidam", reason: "ocr_eidm_to_eidam" },
  { pattern: /\bdalsinek\b/gi, replacement: "danek", reason: "ocr_dalsinek_to_danek" },
  {
    pattern: /\bkure\s+prs\s+rizk\s+chl\b/gi,
    replacement: "kureci prsni rizek chlazeny",
    reason: "expand_truncated_meat_phrase",
  },
  { pattern: /\bplatky\b/gi, replacement: "platky", reason: "normalize_platek_form" },
];

function nonEmptyString(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed ? trimmed : null;
}

function normalizeWhitespace(value: string): string {
  return value.replace(/\s+/g, " ").trim();
}

function titleCase(value: string): string {
  return value
    .split(" ")
    .filter(Boolean)
    .map((token) => {
      const lower = token.toLowerCase();
      if (/^\d/.test(lower)) return lower;
      if (lower.length <= 2) return lower;
      return lower.charAt(0).toUpperCase() + lower.slice(1);
    })
    .join(" ");
}

function standardizeUnits(value: string): string {
  let out = value;
  out = out.replace(/(\d)\s*([.,]\s*\d+)?\s*(kg|g|ml|l|ks)\b/gi, (_, whole, fraction, unit) => {
    const decimal = typeof fraction === "string" ? fraction.replace(/\s+/g, "") : "";
    return `${whole}${decimal} ${String(unit).toLowerCase()}`;
  });
  out = out.replace(/(\d)\s*%/g, "$1 %");
  out = out.replace(/\s+/g, " ").trim();
  return out;
}

function stripPromoNoise(value: string): { clean: string; removed: string[] } {
  let out = value;
  const removed: string[] = [];
  for (const promo of PROMO_PATTERNS) {
    const before = out;
    out = out.replace(promo.pattern, " ");
    if (before !== out) removed.push(promo.token);
  }
  return { clean: normalizeWhitespace(out), removed };
}

function applyOcrReplacements(value: string): { normalized: string; reasons: string[]; corrections: number } {
  let out = value;
  const reasons: string[] = [];
  let corrections = 0;
  for (const rule of OCR_REPLACEMENTS) {
    const before = out;
    out = out.replace(rule.pattern, rule.replacement);
    if (before !== out) {
      reasons.push(rule.reason);
      corrections += 1;
    }
  }
  return { normalized: normalizeWhitespace(out), reasons, corrections };
}

function tokenize(value: string): string[] {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .split(/\s+/)
    .map((t) => t.trim())
    .filter(Boolean);
}

function scoreConfidence(params: { correctedCount: number; tokenCount: number; removedPromoCount: number }): number {
  let score = 0.92;
  if (params.correctedCount > 0) score -= Math.min(0.18, params.correctedCount * 0.06);
  if (params.tokenCount <= 1) score -= 0.42;
  else if (params.tokenCount <= 2) score -= 0.28;
  if (params.removedPromoCount > 0) score += 0.03;
  if (score < 0.15) score = 0.15;
  if (score > 0.97) score = 0.97;
  return Math.round(score * 100) / 100;
}

export function normalizeProductDisplayTitle(input: {
  rawTitle: string | null | undefined;
  normalizedName?: string | null | undefined;
  /** Runtime BOD98 audit — jedna událost při inference titulku (rules). */
  bod98Audit?: { entityType: string; entityId: string };
}): ProductTitleNormalizationResult {
  const rawTitle = nonEmptyString(input.rawTitle) ?? nonEmptyString(input.normalizedName);

  if (!rawTitle) {
    const emptyResult = {
      rawTitle: null,
      canonicalTitle: null,
      shouldApplyCanonical: false,
      confidence: 0.2,
      method: "rules_ocr_promo_cleanup" as const,
      ruleVersion: TITLE_NORMALIZATION_VERSION,
      removedPromoTokens: [],
      reasonCodes: ["missing_title_input"],
      searchAliasTokens: [],
      provenance: {
        inference_used: true as const,
        inference_type: "rules_ocr_promo_cleanup" as const,
        source_fields_used: ["raw_title"],
        formula_or_rule_id: "TITLE_RULES_V1",
        confidence: 0.2,
        computed_at: new Date().toISOString(),
        computed_by_version: TITLE_NORMALIZATION_VERSION,
      },
    };
    if (input.bod98Audit) {
      appendInferenceAuditEventNdjson(
        createInferenceAuditEvent({
          entityType: input.bod98Audit.entityType,
          entityId: input.bod98Audit.entityId,
          fieldName: "product_display_title",
          valueKind: "fallback",
          confidence: null,
          reason: "missing_title_input",
          pipelineVersion: TITLE_NORMALIZATION_VERSION,
          modelVersion: null,
          promptVersion: null,
          source: "rules:product_title_normalization",
          invocation: "rules",
        }),
      );
    }
    return emptyResult;
  }

  const lowered = normalizeWhitespace(rawTitle.toLowerCase());
  const stripped = stripPromoNoise(lowered);
  const corrected = applyOcrReplacements(stripped.clean);
  const standardized = standardizeUnits(corrected.normalized);
  const canonical = titleCase(standardized);
  const tokenCount = tokenize(canonical).length;
  const confidence = scoreConfidence({
    correctedCount: corrected.corrections,
    tokenCount,
    removedPromoCount: stripped.removed.length,
  });
  const shouldApplyCanonical = confidence >= 0.6 && canonical.length >= 3;

  const out: ProductTitleNormalizationResult = {
    rawTitle,
    canonicalTitle: canonical || null,
    shouldApplyCanonical,
    confidence,
    method: "rules_ocr_promo_cleanup",
    ruleVersion: TITLE_NORMALIZATION_VERSION,
    removedPromoTokens: stripped.removed,
    reasonCodes: [
      ...(stripped.removed.length > 0 ? ["promo_noise_removed"] : []),
      ...corrected.reasons,
      ...(shouldApplyCanonical ? ["canonical_title_ready"] : ["low_confidence_fallback"]),
    ],
    searchAliasTokens: [...new Set([...tokenize(rawTitle), ...tokenize(canonical)])],
    provenance: {
      inference_used: true as const,
      inference_type: "rules_ocr_promo_cleanup",
      source_fields_used: ["raw_title", "normalized_name"],
      formula_or_rule_id: "TITLE_RULES_V1",
      confidence,
      computed_at: new Date().toISOString(),
      computed_by_version: TITLE_NORMALIZATION_VERSION,
    },
  };

  if (input.bod98Audit) {
    appendInferenceAuditEventNdjson(
      createInferenceAuditEvent({
        entityType: input.bod98Audit.entityType,
        entityId: input.bod98Audit.entityId,
        fieldName: "product_display_title",
        valueKind: shouldApplyCanonical ? "inferred" : "fallback",
        confidence,
        reason: out.reasonCodes.join("|"),
        pipelineVersion: TITLE_NORMALIZATION_VERSION,
        modelVersion: null,
        promptVersion: null,
        source: "rules:product_title_normalization",
        invocation: "rules",
      }),
    );
  }

  return out;
}
