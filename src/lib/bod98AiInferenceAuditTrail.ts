/**
 * BOD 98 — auditovatelný kontrakt pro hodnoty inferred / calculated / AI doplněk.
 * Nemění výpočty — jen normalizuje validaci záznamu pro log / DB / export.
 */

export const BOD98_INFERENCE_AUDIT_CONTRACT_VERSION =
  "bod98.inference_audit.v1" as const;

export type InferenceAuditValueKind =
  | "exact"
  | "inferred"
  | "calculated"
  | "fallback"
  | "rejected"
  | "missing";

/** Jak vznikla hodnota na inference vrstvě (LLM vyžaduje model/prompt verze). */
export type InferenceAuditInvocation = "none" | "llm" | "rules" | "heuristic";

export type InferenceAuditEvent = {
  contract_version: typeof BOD98_INFERENCE_AUDIT_CONTRACT_VERSION;
  entityType: string;
  entityId: string;
  fieldName: string;
  valueKind: InferenceAuditValueKind;
  /** Pro inferred/calculated typicky 0–1; u missing/rejected může být null. */
  confidence: number | null;
  reason: string;
  pipelineVersion: string;
  /** Pro LLM povinné při validaci; jinak null. */
  modelVersion: string | null;
  promptVersion: string | null;
  /** Kanonický zdroj / název pipeline kroku (např. `ai:title_fixer`). */
  source: string;
  createdAt: string;
  invocation: InferenceAuditInvocation;
};

export type InferenceAuditValidationResult = {
  ok: boolean;
  violations: string[];
};

function nonEmpty(s: string | null | undefined): boolean {
  return typeof s === "string" && s.trim().length > 0;
}

function isAiLikeSource(source: string): boolean {
  const s = source.trim().toLowerCase();
  return (
    s.startsWith("ai:") ||
    s.includes("openai") ||
    s.includes("gpt") ||
    s.includes("anthropic") ||
    s.includes("gemini") ||
    s.includes("llm")
  );
}

/**
 * Validuje auditní záznam podle pravidel BOD 98 (self-check / zápis do logů).
 */
export function validateInferenceAuditEvent(
  event: InferenceAuditEvent,
): InferenceAuditValidationResult {
  const violations: string[] = [];

  if (!nonEmpty(event.entityType)) violations.push("entityType_required");
  if (!nonEmpty(event.entityId)) violations.push("entityId_required");
  if (!nonEmpty(event.fieldName)) violations.push("fieldName_required");
  if (!nonEmpty(event.pipelineVersion)) violations.push("pipelineVersion_required");
  if (!nonEmpty(event.createdAt)) violations.push("createdAt_required");
  if (!nonEmpty(event.source)) violations.push("source_required");

  const inferredLike =
    event.valueKind === "inferred" || event.valueKind === "calculated";

  if (inferredLike) {
    if (
      event.confidence == null ||
      typeof event.confidence !== "number" ||
      !Number.isFinite(event.confidence)
    ) {
      violations.push("inferred_requires_finite_confidence");
    }
    if (!nonEmpty(event.reason)) {
      violations.push("inferred_requires_reason");
    }
  }

  const needsLlmVersions =
    event.invocation === "llm" || isAiLikeSource(event.source);

  if (needsLlmVersions) {
    if (!nonEmpty(event.modelVersion)) {
      violations.push("ai_requires_modelVersion");
    }
    if (!nonEmpty(event.promptVersion)) {
      violations.push("ai_requires_promptVersion");
    }
    if (!nonEmpty(event.pipelineVersion)) {
      violations.push("ai_requires_pipelineVersion");
    }
  }

  if (event.valueKind === "fallback" || event.valueKind === "rejected") {
    if (!nonEmpty(event.reason)) {
      violations.push(`${event.valueKind}_requires_explicit_reason`);
    }
  }

  if (event.valueKind === "missing") {
    if (!nonEmpty(event.reason)) {
      violations.push("missing_requires_explicit_reason");
    }
  }

  if (event.valueKind === "exact") {
    if (event.invocation === "llm") {
      violations.push("exact_must_not_use_llm_invocation");
    }
    if (isAiLikeSource(event.source)) {
      violations.push("exact_must_not_use_ai_like_source");
    }
  }

  return { ok: violations.length === 0, violations };
}

/** Vytvoří audit řádek s ISO časem (volitelně pro budoucí emit z runtime). */
export function createInferenceAuditEvent(
  partial: Omit<
    InferenceAuditEvent,
    "contract_version" | "createdAt"
  > & { createdAt?: string },
): InferenceAuditEvent {
  return {
    contract_version: BOD98_INFERENCE_AUDIT_CONTRACT_VERSION,
    ...partial,
    createdAt: partial.createdAt ?? new Date().toISOString(),
  };
}

/**
 * Dokumentace — kde v codebase vznikají inference / AI doplněné hodnoty (neexhaustivní).
 * Aktualizovat při přidání nových AI vrstev.
 */
export const BOD98_INFERENCE_CODE_PATHS: readonly string[] = [
  "src/lib/bod98InferenceAuditAppendOnly.ts — append-only NDJSON test-results/bod98/inference-audit-append.ndjson",
  "scripts/bod98-runtime-audit-check.ts — runtime evidence test-results/bod98/runtime-audit-events.json",
  "src/lib/editorial_source_metadata (OfferRow) — provenance price_total, title, unit_price, …",
  "src/lib/priceInference.ts — PRICE_INFERENCE_VERSION + inference_used + inferMissingPriceFields audit emit",
  "src/lib/productTitleNormalization.ts — normalizeProductDisplayTitle bod98Audit emit",
  "src/lib/runtimeSelfHealing.ts — applyRuntimeSelfHealing bod98Audit emit per healed field",
  "src/lib/homepageExplanationLayer.ts — homepage_explanation metadata",
  "src/lib/runtimeSelfHealing.ts — inference_type runtime_self_healing",
  "src/lib/ocrRescuePricing.ts — ocr_rescue_pricing",
  "src/lib/productTitleNormalization.ts — rules / inference_used",
  "src/lib/basketCompletion.ts — basket_completion_* pole na řádku",
  "src/lib/mapOfferToProductCard.ts — čtení homepage_explanation + confidence heuristiky",
  "src/lib/absurdInferenceGuardrails.ts — ABSURD_INFERENCE_GUARDRAIL_VERSION",
  "src/app/api/admin/homepage-explanations/route.ts — homepage_explanation_traces",
  "src/domain/offers/priceSourceOfTruth.ts — valueKind z metadata / sloupce",
];
