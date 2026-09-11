import { getSupabaseAdmin } from "@/lib/supabaseAdmin";
import type { OfferRow } from "@/lib/offerDisplay";
import { formatStoreDisplayName } from "@/lib/storeDisplayName";
import { promoTypeLabelCs } from "@/domain/offers/priceModel";
import {
  getProductTypeImageUrl,
  inferProductTypeImageKey,
  isTrustedProductTypeStorageKey,
} from "@/lib/product-types";
import { normalizeProductNameForMatch } from "@/domain/offers/normalizeName";
import {
  evaluateFeaturedPlacement,
  validateFeaturedPlacementPayload,
} from "@/lib/featuredPlacements";
import {
  evaluateSponsoredPlacement,
  validateSponsoredPlacementPayload,
} from "@/lib/sponsoredPlacements";
import {
  inferMissingPriceFields,
  parseInferenceNumber,
} from "@/lib/priceInference";
import { normalizeProductDisplayTitle } from "@/lib/productTitleNormalization";
import { buildIdempotencyKey } from "@/lib/writeIdempotency";
import { emitBusinessAuditEvent } from "@/lib/businessAudit";

type ProductOverrideRow = {
  entity_key: string;
  entity_key_type: string;
  draft_payload: Record<string, unknown> | null;
  admin_override_payload: Record<string, unknown> | null;
  approved_payload: Record<string, unknown> | null;
  admin_lock_ai: boolean | null;
  updated_at: string | null;
  published_at: string | null;
};

type ProductTermRuleRow = {
  canonical_term: string;
  term: string;
  rule_type: "synonym" | "negative_alias" | "search_keyword";
  enabled: boolean;
  explanation: string | null;
};

type ProductMatchingRuleRow = {
  left_term: string;
  right_term: string;
  polarity: "positive" | "negative";
  explanation: string;
  enabled: boolean;
  admin_override: boolean;
};

type MediaLibraryRow = {
  id: number;
  asset_key: string;
  file_url: string;
  file_type: string;
  width: number | null;
  height: number | null;
  checksum: string | null;
  created_at: string | null;
};

type AssetAssignmentRow = {
  entity_type: string;
  entity_key: string;
  surface: string;
  asset_id: number | null;
  asset_url: string | null;
  is_hidden: boolean;
  is_locked: boolean;
  workflow_state: string;
  published_at: string | null;
  updated_at: string | null;
};

export type ProductEditorialAuditEntry = {
  id: string;
  entity_key: string;
  action: string;
  actor_email: string | null;
  previous_payload: Record<string, unknown> | null;
  next_payload: Record<string, unknown> | null;
  created_at: string;
};

export type ResolvedFieldMetadata = {
  source: "original" | "override" | "inferred" | "calculated" | "fallback";
  confidence: number;
  updated_at: string | null;
  pipeline_version: string | null;
  value?: unknown;
  inference_used?: boolean;
  inference_type?: string;
  source_fields_used?: string[];
  formula_or_rule_id?: string;
  computed_at?: string;
  computed_by_version?: string;
};

export type OfferFieldMetadata = Record<string, ResolvedFieldMetadata>;

export type EditorialOffer = OfferRow & {
  editorial_entity_key?: string | null;
  editorial_title?: string | null;
  editorial_image_url?: string | null;
  editorial_hide_image?: boolean;
  editorial_alt_text?: string | null;
  editorial_matching_key?: string | null;
  editorial_matching_explanation?: string | null;
  editorial_keywords?: string[];
  editorial_source_metadata?: OfferFieldMetadata;
  seo_title?: string | null;
  seo_description?: string | null;
  seo_keywords?: string[];
  search_keywords?: string[];
  editorial_manual_rank?: number | null;
  editorial_section_key?: string | null;
  editorial_card_size?: string | null;
  editorial_featured?: boolean;
  editorial_featured_priority?: number | null;
  editorial_featured_slot_type?: string | null;
  editorial_featured_placement?: string | null;
  editorial_featured_category?: string | null;
  editorial_featured_subcategory?: string | null;
  editorial_featured_segment?: string | null;
  editorial_highlight_color?: string | null;
  editorial_sponsored?: boolean;
  editorial_sponsored_priority?: number | null;
  editorial_sponsored_placement?: string | null;
  editorial_sponsored_store_id?: string | null;
  editorial_sponsored_starts_at?: string | null;
  editorial_sponsored_ends_at?: string | null;
  editorial_hide_card?: boolean;
  editorial_explain?: string[];
};

type RawConflictLookupRow = {
  id: number | string;
  extracted_name: string | null;
};

export type EditorialReviewQueueItem = {
  queue_item_id: string;
  queue_type: string;
  import_id?: string | number | null;
  store_id?: string | number | null;
  extracted_name: string | null;
  product_family_key: string | null;
  comparable_group_key: string | null;
  review_status?: string | null;
  review_reason?: string | null;
  pipeline_version?: string | null;
  generated_at?: string | null;
  detail: Record<string, unknown> | null;
};

export type EditorialRuntimeContext = {
  persona?: "guest" | "logged_in" | "cart_user" | "watchlist_user" | string;
  previewAt?: string;
  experimentSeed?: string;
  includeUnpublished?: boolean;
};

export type MediaAssetRecord = {
  id: number;
  assetKey: string;
  fileUrl: string;
  fileType: string;
  width: number | null;
  height: number | null;
  checksum: string | null;
  createdAt: string | null;
};

function nonEmptyString(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed ? trimmed : null;
}

function parseFiniteNumber(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string") {
    const normalized = value.trim().replace(/\s/g, "").replace(",", ".");
    if (!normalized) return null;
    const parsed = Number(normalized);
    return Number.isFinite(parsed) ? parsed : null;
  }
  return null;
}

function parseBooleanOrNull(value: unknown): boolean | null {
  if (typeof value === "boolean") return value;
  if (typeof value === "string") {
    const normalized = value.trim().toLowerCase();
    if (normalized === "true") return true;
    if (normalized === "false") return false;
  }
  return null;
}

function isTransientFetchError(error: unknown): boolean {
  const message =
    error && typeof error === "object" && "message" in error
      ? String((error as { message?: unknown }).message ?? "")
      : String(error ?? "");
  return /fetch failed|network|ECONNRESET|ENOTFOUND|ETIMEDOUT/i.test(message);
}

async function sleep(ms: number) {
  await new Promise((resolve) => setTimeout(resolve, ms));
}

async function withSupabaseRetry<T>(fn: () => Promise<T>, maxAttempts = 3): Promise<T> {
  let lastError: unknown = null;
  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    try {
      return await fn();
    } catch (error) {
      lastError = error;
      if (!isTransientFetchError(error) || attempt >= maxAttempts) {
        throw error;
      }
      await sleep(150 * attempt);
    }
  }
  throw lastError;
}

function chunk<T>(items: T[], size: number): T[][] {
  if (size <= 0) return [items];
  const out: T[][] = [];
  for (let i = 0; i < items.length; i += size) {
    out.push(items.slice(i, i + size));
  }
  return out;
}

function toStringArray(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value
    .filter((item): item is string => typeof item === "string")
    .map((item) => item.trim())
    .filter(Boolean);
}

function toStringSet(value: unknown): Set<string> {
  return new Set(toStringArray(value));
}

function enforceLockedFields(
  previousPayload: Record<string, unknown> | null | undefined,
  nextPayload: Record<string, unknown>,
  lockedFields: Set<string>,
): Record<string, unknown> {
  if (lockedFields.size === 0) return nextPayload;
  const merged: Record<string, unknown> = { ...nextPayload };
  for (const field of lockedFields) {
    if (!Object.prototype.hasOwnProperty.call(previousPayload ?? {}, field)) continue;
    merged[field] = (previousPayload ?? {})[field];
  }
  if (lockedFields.size > 0) {
    merged.locked_fields = [...lockedFields];
  }
  return merged;
}

function getEntityKey(offer: OfferRow): string {
  return (
    nonEmptyString(offer.product_family_key) ??
    nonEmptyString(offer.comparable_group_key) ??
    normalizeProductNameForMatch(
      nonEmptyString(offer.normalized_name) ??
        nonEmptyString(offer.extracted_name) ??
        String(offer.id),
    )
  );
}

async function loadPublishedTermRules(): Promise<ProductTermRuleRow[]> {
  try {
    const { data, error } = await withSupabaseRetry(async () => {
      const supabase = getSupabaseAdmin();
      return supabase
        .from("product_term_rules")
        .select("canonical_term, term, rule_type, enabled, explanation")
        .eq("enabled", true);
    });

    if (error) {
      console.warn("[offerEditorial] product_term_rules load failed:", error.message);
      return [];
    }

    return (data ?? []) as ProductTermRuleRow[];
  } catch (error) {
    console.warn("[offerEditorial] product_term_rules unavailable:", error);
    return [];
  }
}

async function loadPublishedMatchingRules(): Promise<ProductMatchingRuleRow[]> {
  try {
    const { data, error } = await withSupabaseRetry(async () => {
      const supabase = getSupabaseAdmin();
      return supabase
        .from("product_matching_rules")
        .select("left_term, right_term, polarity, explanation, enabled, admin_override")
        .eq("enabled", true);
    });

    if (error) {
      console.warn("[offerEditorial] product_matching_rules load failed:", error.message);
      return [];
    }

    return (data ?? []) as ProductMatchingRuleRow[];
  } catch (error) {
    console.warn("[offerEditorial] product_matching_rules unavailable:", error);
    return [];
  }
}

async function loadOverrides(entityKeys: string[]): Promise<Map<string, ProductOverrideRow>> {
  const uniqueKeys = [...new Set(entityKeys.filter(Boolean))];
  if (uniqueKeys.length === 0) return new Map();

  try {
    const rows: ProductOverrideRow[] = [];
    for (const keys of chunk(uniqueKeys, 60)) {
      const { data, error } = await withSupabaseRetry(async () => {
        const supabase = getSupabaseAdmin();
        return supabase
          .from("product_editorial_overrides")
          .select(
            "entity_key, entity_key_type, draft_payload, admin_override_payload, approved_payload, admin_lock_ai, updated_at, published_at",
          )
          .in("entity_key", keys);
      });

      if (error) {
        console.warn("[offerEditorial] overrides load failed:", error.message);
        return new Map();
      }
      rows.push(...((data ?? []) as ProductOverrideRow[]));
    }

    return new Map(rows.map((row) => [row.entity_key, row]));
  } catch (error) {
    console.warn("[offerEditorial] overrides unavailable:", error);
    return new Map();
  }
}

async function loadPublishedAssetAssignments(
  entityKeys: string[],
): Promise<Map<string, AssetAssignmentRow>> {
  const uniqueKeys = [...new Set(entityKeys.filter(Boolean))];
  if (uniqueKeys.length === 0) return new Map();
  try {
    const rows: AssetAssignmentRow[] = [];
    for (const keys of chunk(uniqueKeys, 60)) {
      const { data, error } = await withSupabaseRetry(async () => {
        const supabase = getSupabaseAdmin();
        return supabase
          .from("entity_asset_assignments")
          .select(
            "entity_type, entity_key, surface, asset_id, asset_url, is_hidden, is_locked, workflow_state, published_at, updated_at",
          )
          .eq("entity_type", "product")
          .eq("surface", "product_image")
          .eq("workflow_state", "published")
          .in("entity_key", keys);
      });
      if (error) {
        console.warn("[offerEditorial] asset assignments load failed:", error.message);
        return new Map();
      }
      rows.push(...((data ?? []) as AssetAssignmentRow[]));
    }
    return new Map(rows.map((row) => [row.entity_key, row]));
  } catch (error) {
    console.warn("[offerEditorial] asset assignments unavailable:", error);
    return new Map();
  }
}

function resolveImageFromOverride(payload: Record<string, unknown> | null | undefined): string | null {
  if (!payload) return null;
  const imageUrl = nonEmptyString(payload.image_url);
  if (imageUrl && !/placehold\.co\//i.test(imageUrl)) return imageUrl;
  const storageKey = nonEmptyString(payload.image_storage_key);
  if (storageKey && isTrustedProductTypeStorageKey(storageKey)) {
    return getProductTypeImageUrl(storageKey);
  }
  return null;
}

function inferImageUrl(offer: OfferRow): string | null {
  const inferred = inferProductTypeImageKey(
    offer.extracted_name,
    offer.brand,
    offer.normalized_name,
    [
      offer.product_family_key,
      offer.comparable_group_key,
      offer.duplicate_candidate_key,
      offer.editorial_matching_key,
    ].filter(Boolean).join(" "),
  );
  return inferred && isTrustedProductTypeStorageKey(inferred)
    ? getProductTypeImageUrl(inferred)
    : null;
}

function resolveField<T>(params: {
  overrideValue: T | null | undefined;
  approvedValue: T | null | undefined;
  originalValue: T | null | undefined;
  inferredValue?: T | null | undefined;
  fallbackValue?: T | null | undefined;
  updatedAt?: string | null;
  pipelineVersion?: string | null;
}): { value: T | null | undefined; metadata: ResolvedFieldMetadata } {
  if (params.overrideValue != null && params.overrideValue !== "") {
    return {
      value: params.overrideValue,
      metadata: {
        source: "override",
        confidence: 1,
        updated_at: params.updatedAt ?? null,
        pipeline_version: params.pipelineVersion ?? null,
      },
    };
  }

  if (params.approvedValue != null && params.approvedValue !== "") {
    return {
      value: params.approvedValue,
      metadata: {
        source: "override",
        confidence: 0.95,
        updated_at: params.updatedAt ?? null,
        pipeline_version: params.pipelineVersion ?? null,
      },
    };
  }

  if (params.originalValue != null && params.originalValue !== "") {
    return {
      value: params.originalValue,
      metadata: {
        source: "original",
        confidence: 0.9,
        updated_at: null,
        pipeline_version: params.pipelineVersion ?? null,
      },
    };
  }

  if (params.inferredValue != null && params.inferredValue !== "") {
    return {
      value: params.inferredValue,
      metadata: {
        source: "inferred",
        confidence: 0.55,
        updated_at: null,
        pipeline_version: params.pipelineVersion ?? null,
      },
    };
  }

  return {
    value: params.fallbackValue ?? null,
    metadata: {
      source: "fallback",
      confidence: 0.2,
      updated_at: null,
      pipeline_version: params.pipelineVersion ?? null,
    },
  };
}

function parseIsoDate(value: unknown): Date | null {
  if (typeof value !== "string" || value.trim() === "") return null;
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? null : d;
}

function normalizeWorkflowState(
  value: unknown,
): "draft" | "pending_review" | "approved" | "published" | "rejected" | "rolled_back" | null {
  if (typeof value !== "string") return null;
  const normalized = value.trim().toLowerCase();
  if (
    normalized === "draft" ||
    normalized === "pending_review" ||
    normalized === "approved" ||
    normalized === "published" ||
    normalized === "rejected" ||
    normalized === "rolled_back"
  ) {
    return normalized;
  }
  return null;
}

function shouldExposePayloadPublic(
  payload: Record<string, unknown>,
  context: EditorialRuntimeContext,
): boolean {
  if (context.includeUnpublished) return true;
  const state = normalizeWorkflowState(payload.workflow_state);
  if (!state) return true;
  return state === "published" || state === "rolled_back";
}

function hashString(input: string): number {
  let hash = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return Math.abs(hash >>> 0);
}

function applyRuntimePayloadTransforms(
  payload: Record<string, unknown>,
  params: {
    entityKey: string;
    context: EditorialRuntimeContext;
    explain: string[];
  },
): Record<string, unknown> {
  const out: Record<string, unknown> = { ...payload };
  const now = params.context.previewAt
    ? parseIsoDate(params.context.previewAt) ?? new Date(params.context.previewAt)
    : new Date();

  const startsAt = parseIsoDate(payload.campaign_starts_at);
  const endsAt = parseIsoDate(payload.campaign_ends_at);
  if ((startsAt && now < startsAt) || (endsAt && now > endsAt)) {
    out.hide_card = true;
    params.explain.push("campaign_window_inactive");
  } else if (startsAt || endsAt) {
    params.explain.push("campaign_window_active");
  }

  const experimentEnabled = Boolean(payload.experiment_enabled);
  if (experimentEnabled) {
    const experimentId = nonEmptyString(payload.experiment_id) ?? "default-experiment";
    const split = Number(payload.experiment_split_percent);
    const splitPercent = Number.isFinite(split) ? Math.min(100, Math.max(0, split)) : 50;
    const seed = params.context.experimentSeed ?? params.context.persona ?? "anonymous";
    const bucket = hashString(`${experimentId}:${params.entityKey}:${seed}`) % 100;
    const variant = bucket < splitPercent ? "A" : "B";
    const variantA = (payload.experiment_variant_a ?? null) as Record<string, unknown> | null;
    const variantB = (payload.experiment_variant_b ?? null) as Record<string, unknown> | null;
    const chosen = variant === "A" ? variantA : variantB;
    if (chosen && typeof chosen === "object") {
      Object.assign(out, chosen);
      out.experiment_variant = variant;
      params.explain.push(`experiment:${experimentId}:${variant}`);
    }
  }

  if (params.context.persona && typeof payload.segment_overrides === "object" && payload.segment_overrides != null) {
    const segmentOverrides = payload.segment_overrides as Record<string, unknown>;
    const override = segmentOverrides[params.context.persona];
    if (override && typeof override === "object") {
      Object.assign(out, override as Record<string, unknown>);
      params.explain.push(`segment:${params.context.persona}`);
    }
  }

  return out;
}

function matchRuleApplies(rule: ProductMatchingRuleRow, haystack: string): boolean {
  return haystack.includes(normalizeProductNameForMatch(rule.left_term)) &&
    haystack.includes(normalizeProductNameForMatch(rule.right_term));
}

function buildMatchingContext(offer: OfferRow, termRules: ProductTermRuleRow[], matchingRules: ProductMatchingRuleRow[]) {
  const baseText = normalizeProductNameForMatch(
    [
      offer.product_family_key,
      offer.comparable_group_key,
      offer.normalized_name,
      offer.extracted_name,
      offer.brand,
      offer.category,
      offer.subcategory,
    ]
      .filter(Boolean)
      .join(" "),
  );

  const synonyms = termRules.filter(
    (rule) => rule.rule_type === "synonym" && baseText.includes(normalizeProductNameForMatch(rule.term)),
  );
  const negativeAliases = termRules.filter(
    (rule) =>
      rule.rule_type === "negative_alias" &&
      baseText.includes(normalizeProductNameForMatch(rule.term)),
  );

  const directPositive = matchingRules.find(
    (rule) => rule.polarity === "positive" && matchRuleApplies(rule, baseText),
  );
  const directNegative = matchingRules.find(
    (rule) => rule.polarity === "negative" && matchRuleApplies(rule, baseText),
  );

  const synonymCanonical = synonyms[0]?.canonical_term
    ? normalizeProductNameForMatch(synonyms[0].canonical_term)
    : null;
  const matchingKey =
    directNegative || negativeAliases.length > 0
      ? baseText
      : synonymCanonical ?? baseText;

  const explanation = directNegative
    ? directNegative.explanation || "Negative matching rule blocked merge."
    : negativeAliases[0]
      ? `Negative alias ${negativeAliases[0].term} blocks canonical merge`
    : directPositive
      ? directPositive.explanation || "Positive matching rule joined records."
      : synonyms[0]
        ? `Synonym ${synonyms[0].term} -> ${synonyms[0].canonical_term}`
        : "Import/product family match";

  return {
    matchingKey,
    explanation,
    keywords: [
      ...new Set([
        ...synonyms.map((rule) => rule.term),
        ...termRules
          .filter(
            (rule) =>
              rule.rule_type === "search_keyword" &&
              baseText.includes(normalizeProductNameForMatch(rule.canonical_term)),
          )
          .map((rule) => rule.term),
      ]),
    ],
  };
}

export async function applyOfferEditorial(
  offers: OfferRow[],
  context: EditorialRuntimeContext = {},
): Promise<EditorialOffer[]> {
  if (offers.length === 0) return [];

  const termRules = await loadPublishedTermRules();
  const matchingRules = await loadPublishedMatchingRules();
  const overrides = await loadOverrides(offers.map(getEntityKey));
  const assetAssignments = await loadPublishedAssetAssignments(offers.map(getEntityKey));

  return offers.map((offer) => {
    const entityKey = getEntityKey(offer);
    const override = overrides.get(entityKey);
    const assetAssignment = assetAssignments.get(entityKey);
    const adminPayloadRaw = (override?.admin_override_payload ?? {}) as Record<string, unknown>;
    const approvedPayloadRaw = (override?.approved_payload ?? {}) as Record<string, unknown>;
    const explainReasons: string[] = [];
    const adminPayloadCandidate = shouldExposePayloadPublic(adminPayloadRaw, context)
      ? adminPayloadRaw
      : {};
    const approvedPayloadCandidate = shouldExposePayloadPublic(approvedPayloadRaw, context)
      ? approvedPayloadRaw
      : {};
    const adminPayload = applyRuntimePayloadTransforms(
      adminPayloadCandidate,
      { entityKey, context, explain: explainReasons },
    );
    const approvedPayload = applyRuntimePayloadTransforms(
      approvedPayloadCandidate,
      { entityKey, context, explain: explainReasons },
    );
    const inferredImage = inferImageUrl(offer);
    const updatedAt = override?.updated_at ?? null;
    const pipelineVersion = offer.pipeline_version ?? null;
    const titleNormalization = normalizeProductDisplayTitle({
      rawTitle: nonEmptyString(offer.extracted_name),
      normalizedName: nonEmptyString(offer.normalized_name),
    });
    if (titleNormalization.removedPromoTokens.length > 0) {
      explainReasons.push(
        `title_promo_tokens_removed:${titleNormalization.removedPromoTokens.join(",")}`,
      );
    }
    if (!titleNormalization.shouldApplyCanonical) {
      explainReasons.push("title_low_confidence_fallback");
    } else {
      explainReasons.push("title_canonical_applied");
    }

    const title = resolveField<string>({
      overrideValue: nonEmptyString(adminPayload.title),
      approvedValue: nonEmptyString(approvedPayload.title),
      originalValue: null,
      inferredValue:
        override?.admin_lock_ai === true || !titleNormalization.shouldApplyCanonical
          ? null
          : titleNormalization.canonicalTitle,
      fallbackValue:
        nonEmptyString(offer.extracted_name) ??
        nonEmptyString(offer.normalized_name) ??
        "Produkt",
      updatedAt,
      pipelineVersion,
    });

    const image = resolveField<string>({
      overrideValue: nonEmptyString(assetAssignment?.asset_url) ?? resolveImageFromOverride(adminPayload),
      approvedValue: resolveImageFromOverride(approvedPayload),
      originalValue:
        /placehold\.co\//i.test(nonEmptyString(offer.image_url) ?? "")
          ? null
          : nonEmptyString(offer.image_url),
      inferredValue: override?.admin_lock_ai ? null : inferredImage,
      fallbackValue: null,
      updatedAt,
      pipelineVersion,
    });

    const hideImage =
      Boolean(assetAssignment?.is_hidden) || Boolean(adminPayload.hide_image) || Boolean(approvedPayload.hide_image);
    const altText = resolveField<string>({
      overrideValue: nonEmptyString(adminPayload.alt_text),
      approvedValue: nonEmptyString(approvedPayload.alt_text),
      originalValue: title.value ?? nonEmptyString(offer.extracted_name),
      fallbackValue: "Produkt bez alt textu",
      updatedAt,
      pipelineVersion,
    });
    const storeLabel = resolveField<string>({
      overrideValue: nonEmptyString(adminPayload.store_label),
      approvedValue: nonEmptyString(approvedPayload.store_label),
      originalValue: formatStoreDisplayName(offer.store_id),
      fallbackValue: formatStoreDisplayName(offer.store_id),
      updatedAt,
      pipelineVersion,
    });
    const topLabel = resolveField<string>({
      overrideValue: nonEmptyString(adminPayload.promo_badge),
      approvedValue: nonEmptyString(approvedPayload.promo_badge),
      originalValue: promoTypeLabelCs(offer.promo_type) ?? null,
      fallbackValue: promoTypeLabelCs(offer.promo_type) ?? "",
      updatedAt,
      pipelineVersion,
    });
    const cardHint = resolveField<string>({
      overrideValue: nonEmptyString(adminPayload.card_hint),
      approvedValue: nonEmptyString(approvedPayload.card_hint),
      originalValue: null,
      fallbackValue: null,
      updatedAt,
      pipelineVersion,
    });
    const currentPrice = resolveField<number>({
      overrideValue:
        parseFiniteNumber(adminPayload.current_price) ??
        parseFiniteNumber(adminPayload.price),
      approvedValue:
        parseFiniteNumber(approvedPayload.current_price) ??
        parseFiniteNumber(approvedPayload.price),
      originalValue: parseFiniteNumber(offer.price_total),
      fallbackValue: parseFiniteNumber(offer.price_total),
      updatedAt,
      pipelineVersion,
    });
    const priceInference = inferMissingPriceFields({
      currentPrice: currentPrice.value ?? null,
      originalPrice: parseFiniteNumber(offer.price_standard),
      memberPrice: parseFiniteNumber(offer.price_with_loyalty_card),
      unitPriceValue: parseFiniteNumber(offer.unit_price_value),
      packUnit: nonEmptyString(offer.pack_unit),
      packUnitQuantity: parseInferenceNumber(offer.pack_unit_qty),
      promoText:
        nonEmptyString(adminPayload.promo_text) ??
        nonEmptyString(approvedPayload.promo_text) ??
        nonEmptyString(offer.pipeline_note) ??
        null,
      discountPercent:
        parseFiniteNumber(adminPayload.discount_percent) ??
        parseFiniteNumber(approvedPayload.discount_percent),
      priceAfterSale: parseFiniteNumber(offer.price_after_sale),
      priceTotal: parseFiniteNumber(offer.price_total),
    });
    if (priceInference.warnings.length > 0) {
      explainReasons.push(
        ...priceInference.warnings.map((warning) => `price_inference_${warning}`),
      );
    }
    const originalPrice = resolveField<number>({
      overrideValue: parseFiniteNumber(adminPayload.original_price),
      approvedValue: parseFiniteNumber(approvedPayload.original_price),
      originalValue: parseFiniteNumber(offer.price_standard),
      inferredValue: priceInference.originalPrice?.value ?? null,
      fallbackValue: parseFiniteNumber(offer.price_standard),
      updatedAt,
      pipelineVersion,
    });
    const loyaltyPrice = resolveField<number>({
      overrideValue: parseFiniteNumber(adminPayload.loyalty_price),
      approvedValue: parseFiniteNumber(approvedPayload.loyalty_price),
      originalValue: parseFiniteNumber(offer.price_with_loyalty_card),
      inferredValue: priceInference.memberPrice?.value ?? null,
      fallbackValue: parseFiniteNumber(offer.price_with_loyalty_card),
      updatedAt,
      pipelineVersion,
    });
    const hasLoyaltyCardPrice = resolveField<boolean>({
      overrideValue: parseBooleanOrNull(adminPayload.has_loyalty_card_price),
      approvedValue: parseBooleanOrNull(approvedPayload.has_loyalty_card_price),
      originalValue: parseBooleanOrNull(offer.has_loyalty_card_price),
      fallbackValue: false,
      updatedAt,
      pipelineVersion,
    });
    const preferEffectivePromoUnitPrice = priceInference.effectiveUnitPrice != null;
    const unitPriceValue = resolveField<number>({
      overrideValue: parseFiniteNumber(adminPayload.unit_price_value),
      approvedValue: parseFiniteNumber(approvedPayload.unit_price_value),
      originalValue: preferEffectivePromoUnitPrice ? null : parseFiniteNumber(offer.unit_price_value),
      inferredValue: priceInference.effectiveUnitPrice?.value ?? null,
      fallbackValue: parseFiniteNumber(offer.unit_price_value),
      updatedAt,
      pipelineVersion,
    });
    const unitPriceUnit = resolveField<string>({
      overrideValue: nonEmptyString(adminPayload.unit_price_unit),
      approvedValue: nonEmptyString(approvedPayload.unit_price_unit),
      originalValue: nonEmptyString(offer.unit_price_unit),
      fallbackValue: null,
      updatedAt,
      pipelineVersion,
    });
    const validFrom = resolveField<string>({
      overrideValue: nonEmptyString(adminPayload.valid_from),
      approvedValue: nonEmptyString(approvedPayload.valid_from),
      originalValue: nonEmptyString(offer.valid_from),
      fallbackValue: null,
      updatedAt,
      pipelineVersion,
    });
    const validTo = resolveField<string>({
      overrideValue: nonEmptyString(adminPayload.valid_to),
      approvedValue: nonEmptyString(approvedPayload.valid_to),
      originalValue: nonEmptyString(offer.valid_to),
      fallbackValue: null,
      updatedAt,
      pipelineVersion,
    });
    const packQuantity = resolveField<number>({
      overrideValue: parseFiniteNumber(adminPayload.pack_quantity),
      approvedValue: parseFiniteNumber(approvedPayload.pack_quantity),
      originalValue: parseFiniteNumber(offer.pack_qty),
      fallbackValue: parseFiniteNumber(offer.pack_qty),
      updatedAt,
      pipelineVersion,
    });
    const packUnit = resolveField<string>({
      overrideValue: nonEmptyString(adminPayload.pack_unit),
      approvedValue: nonEmptyString(approvedPayload.pack_unit),
      originalValue: nonEmptyString(offer.pack_unit),
      fallbackValue: null,
      updatedAt,
      pipelineVersion,
    });
    const packUnitQuantity = resolveField<number>({
      overrideValue: parseFiniteNumber(adminPayload.pack_unit_quantity),
      approvedValue: parseFiniteNumber(approvedPayload.pack_unit_quantity),
      originalValue: parseFiniteNumber(offer.pack_unit_qty),
      fallbackValue: parseFiniteNumber(offer.pack_unit_qty),
      updatedAt,
      pipelineVersion,
    });

    const seoTitle = resolveField<string>({
      overrideValue: nonEmptyString(adminPayload.seo_title),
      approvedValue: nonEmptyString(approvedPayload.seo_title),
      originalValue: title.value,
      fallbackValue: title.value,
      updatedAt,
      pipelineVersion,
    });

    const seoDescription = resolveField<string>({
      overrideValue: nonEmptyString(adminPayload.seo_description),
      approvedValue: nonEmptyString(approvedPayload.seo_description),
      originalValue: nonEmptyString(adminPayload.description),
      fallbackValue: title.value,
      updatedAt,
      pipelineVersion,
    });

    const matchingContext = buildMatchingContext(offer, termRules, matchingRules);
    const matchingKey = resolveField<string>({
      overrideValue: nonEmptyString(adminPayload.matching_key_override),
      approvedValue: nonEmptyString(approvedPayload.matching_key_override),
      originalValue: null,
      inferredValue: matchingContext.matchingKey,
      fallbackValue: entityKey,
      updatedAt,
      pipelineVersion,
    });
    const pricePrimaryLabel = resolveField<string>({
      overrideValue: nonEmptyString(adminPayload.price_primary_label),
      approvedValue: nonEmptyString(approvedPayload.price_primary_label),
      originalValue: null,
      fallbackValue: null,
      updatedAt,
      pipelineVersion,
    });
    const priceWithCardLabel = resolveField<string>({
      overrideValue: nonEmptyString(adminPayload.price_with_card_label),
      approvedValue: nonEmptyString(approvedPayload.price_with_card_label),
      originalValue: null,
      fallbackValue: null,
      updatedAt,
      pipelineVersion,
    });
    const priceAfterSaleLabel = resolveField<string>({
      overrideValue: nonEmptyString(adminPayload.price_after_sale_label),
      approvedValue: nonEmptyString(approvedPayload.price_after_sale_label),
      originalValue: null,
      fallbackValue: null,
      updatedAt,
      pipelineVersion,
    });
    const priceWithoutCardLabel = resolveField<string>({
      overrideValue: nonEmptyString(adminPayload.price_without_card_label),
      approvedValue: nonEmptyString(approvedPayload.price_without_card_label),
      originalValue: null,
      fallbackValue: null,
      updatedAt,
      pipelineVersion,
    });
    const imagePlaceholderLabel = resolveField<string>({
      overrideValue: nonEmptyString(adminPayload.image_placeholder_label),
      approvedValue: nonEmptyString(approvedPayload.image_placeholder_label),
      originalValue: null,
      fallbackValue: null,
      updatedAt,
      pipelineVersion,
    });
    const validUntilShortTemplate = resolveField<string>({
      overrideValue: nonEmptyString(adminPayload.valid_until_short_template),
      approvedValue: nonEmptyString(approvedPayload.valid_until_short_template),
      originalValue: null,
      fallbackValue: null,
      updatedAt,
      pipelineVersion,
    });
    const validityUntilTemplate = resolveField<string>({
      overrideValue: nonEmptyString(adminPayload.validity_until_template),
      approvedValue: nonEmptyString(approvedPayload.validity_until_template),
      originalValue: null,
      fallbackValue: null,
      updatedAt,
      pipelineVersion,
    });
    const validityFromTemplate = resolveField<string>({
      overrideValue: nonEmptyString(adminPayload.validity_from_template),
      approvedValue: nonEmptyString(approvedPayload.validity_from_template),
      originalValue: null,
      fallbackValue: null,
      updatedAt,
      pipelineVersion,
    });
    const validityRangeTemplate = resolveField<string>({
      overrideValue: nonEmptyString(adminPayload.validity_range_template),
      approvedValue: nonEmptyString(approvedPayload.validity_range_template),
      originalValue: null,
      fallbackValue: null,
      updatedAt,
      pipelineVersion,
    });

    const metadata: OfferFieldMetadata = {
      title: title.metadata,
      image_url: image.metadata,
      alt_text: altText.metadata,
      seo_title: seoTitle.metadata,
      seo_description: seoDescription.metadata,
      store_label: storeLabel.metadata,
      promo_badge: topLabel.metadata,
      card_hint: cardHint.metadata,
      matching_key: matchingKey.metadata,
      current_price: currentPrice.metadata,
      original_price: originalPrice.metadata,
      loyalty_price: loyaltyPrice.metadata,
      has_loyalty_card_price: hasLoyaltyCardPrice.metadata,
      unit_price_value: unitPriceValue.metadata,
      unit_price_unit: unitPriceUnit.metadata,
      valid_from: validFrom.metadata,
      valid_to: validTo.metadata,
      pack_quantity: packQuantity.metadata,
      pack_unit: packUnit.metadata,
      pack_unit_quantity: packUnitQuantity.metadata,
      price_primary_label: pricePrimaryLabel.metadata,
      price_with_card_label: priceWithCardLabel.metadata,
      price_after_sale_label: priceAfterSaleLabel.metadata,
      price_without_card_label: priceWithoutCardLabel.metadata,
      image_placeholder_label: imagePlaceholderLabel.metadata,
      valid_until_short_template: validUntilShortTemplate.metadata,
      validity_until_template: validityUntilTemplate.metadata,
      validity_from_template: validityFromTemplate.metadata,
      validity_range_template: validityRangeTemplate.metadata,
      price_total: {
        source:
          String(offer.price_total_type ?? "").toLowerCase() === "standard" &&
          !String(offer.source_type ?? "").toLowerCase().includes("ai")
            ? "original"
            : "inferred",
        confidence:
          String(offer.price_total_type ?? "").toLowerCase() === "standard" &&
          !String(offer.source_type ?? "").toLowerCase().includes("ai")
            ? 0.9
            : 0.55,
        updated_at: null,
        pipeline_version: pipelineVersion,
      },
      title_raw: {
        source: "original",
        confidence: 0.9,
        updated_at: null,
        pipeline_version: pipelineVersion,
        value:
          nonEmptyString(offer.extracted_name) ??
          nonEmptyString(offer.normalized_name) ??
          null,
      },
      title_canonical: {
        source: titleNormalization.shouldApplyCanonical ? "inferred" : "fallback",
        confidence: titleNormalization.confidence,
        updated_at: null,
        pipeline_version: titleNormalization.ruleVersion,
        value: titleNormalization.canonicalTitle,
      },
    };
    metadata.title.value = title.value ?? null;
    if (metadata.title.source === "inferred") {
      Object.assign(metadata.title, titleNormalization.provenance);
    }
    if (metadata.original_price.source === "inferred" && priceInference.originalPrice?.provenance) {
      Object.assign(metadata.original_price, priceInference.originalPrice.provenance);
    }
    if (metadata.loyalty_price.source === "inferred" && priceInference.memberPrice?.provenance) {
      Object.assign(metadata.loyalty_price, priceInference.memberPrice.provenance);
    }
    if (
      metadata.unit_price_value.source === "inferred" &&
      priceInference.effectiveUnitPrice?.provenance
    ) {
      Object.assign(metadata.unit_price_value, priceInference.effectiveUnitPrice.provenance);
    }

    const manualRank =
      typeof adminPayload.manual_rank === "number"
        ? adminPayload.manual_rank
        : typeof approvedPayload.manual_rank === "number"
          ? approvedPayload.manual_rank
          : null;
    const sectionKey =
      nonEmptyString(adminPayload.section_key) ??
      nonEmptyString(approvedPayload.section_key) ??
      null;
    const cardSize =
      nonEmptyString(adminPayload.card_size) ??
      nonEmptyString(approvedPayload.card_size) ??
      null;
    const now = context.previewAt
      ? parseIsoDate(context.previewAt) ?? new Date(context.previewAt)
      : new Date();
    const featuredRuntime = evaluateFeaturedPlacement(
      {
        ...approvedPayload,
        ...adminPayload,
      },
      {
        now,
        storeId: offer.store_id,
        category: offer.category,
        subcategory: offer.subcategory,
        segment: context.persona ?? null,
      },
    );
    const featured = featuredRuntime.active;
    if (featuredRuntime.enabled && featuredRuntime.inactiveReason) {
      explainReasons.push(`featured_${featuredRuntime.inactiveReason}`);
    } else if (featured) {
      explainReasons.push("featured_window_active");
    }
    const sponsoredRuntime = evaluateSponsoredPlacement(
      {
        ...approvedPayload,
        ...adminPayload,
      },
      {
        now,
        storeId: offer.store_id,
      },
    );
    const sponsored = sponsoredRuntime.active;
    if (sponsoredRuntime.enabled && sponsoredRuntime.inactiveReason) {
      explainReasons.push(`sponsored_${sponsoredRuntime.inactiveReason}`);
    } else if (sponsored) {
      explainReasons.push("sponsored_window_active");
    }
    const hideCard = Boolean(adminPayload.hide_card) || Boolean(approvedPayload.hide_card);
    if (hideCard) {
      explainReasons.push("hidden_by_runtime_rule");
    }
    const workflowState =
      normalizeWorkflowState(adminPayload.workflow_state) ??
      normalizeWorkflowState(approvedPayload.workflow_state);
    if (workflowState) {
      explainReasons.push(`workflow:${workflowState}`);
    }
    const matchingExplanationBase =
      nonEmptyString(adminPayload.matching_explanation) ??
      nonEmptyString(approvedPayload.matching_explanation) ??
      matchingContext.explanation;
    const matchingExplanation = [matchingExplanationBase, ...explainReasons]
      .filter(Boolean)
      .join(" | ");

    return {
      ...offer,
      price_total: currentPrice.value ?? offer.price_total,
      price_standard: originalPrice.value ?? offer.price_standard,
      price_with_loyalty_card: loyaltyPrice.value ?? offer.price_with_loyalty_card,
      has_loyalty_card_price:
        hasLoyaltyCardPrice.value ?? offer.has_loyalty_card_price,
      unit_price_value: unitPriceValue.value ?? offer.unit_price_value,
      unit_price_unit: unitPriceUnit.value ?? offer.unit_price_unit,
      valid_from: validFrom.value ?? offer.valid_from,
      valid_to: validTo.value ?? offer.valid_to,
      pack_qty: packQuantity.value ?? offer.pack_qty,
      pack_unit: packUnit.value ?? offer.pack_unit,
      pack_unit_qty: packUnitQuantity.value ?? offer.pack_unit_qty,
      extracted_name: title.value ?? offer.extracted_name,
      editorial_entity_key: entityKey,
      editorial_title: title.value ?? null,
      editorial_store_label: storeLabel.value ?? null,
      editorial_image_url: hideImage ? null : image.value ?? null,
      editorial_hide_image: hideImage,
      editorial_alt_text: altText.value ?? null,
      editorial_promo_badge: topLabel.value ?? null,
      editorial_card_hint: cardHint.value ?? null,
      editorial_matching_key: matchingKey.value ?? entityKey,
      editorial_matching_explanation: matchingExplanation,
      editorial_price_primary_label: pricePrimaryLabel.value ?? null,
      editorial_price_with_card_label: priceWithCardLabel.value ?? null,
      editorial_price_after_sale_label: priceAfterSaleLabel.value ?? null,
      editorial_price_without_card_label: priceWithoutCardLabel.value ?? null,
      editorial_image_placeholder_label: imagePlaceholderLabel.value ?? null,
      editorial_valid_until_short_template: validUntilShortTemplate.value ?? null,
      editorial_validity_until_template: validityUntilTemplate.value ?? null,
      editorial_validity_from_template: validityFromTemplate.value ?? null,
      editorial_validity_range_template: validityRangeTemplate.value ?? null,
      editorial_keywords: [
        ...new Set([
          ...matchingContext.keywords,
          ...titleNormalization.searchAliasTokens,
          ...toStringArray(adminPayload.search_keywords),
          ...toStringArray(approvedPayload.search_keywords),
        ]),
      ],
      editorial_source_metadata: metadata,
      seo_title: seoTitle.value ?? null,
      seo_description: seoDescription.value ?? null,
      seo_keywords: [
        ...new Set([
          ...toStringArray(adminPayload.seo_keywords),
          ...toStringArray(approvedPayload.seo_keywords),
        ]),
      ],
      search_keywords: [
        ...new Set([
          ...matchingContext.keywords,
          ...titleNormalization.searchAliasTokens,
          ...toStringArray(adminPayload.search_keywords),
          ...toStringArray(approvedPayload.search_keywords),
        ]),
      ],
      editorial_manual_rank: manualRank,
      editorial_section_key: sectionKey,
      editorial_card_size: cardSize,
      editorial_featured: featured,
      editorial_featured_priority: featured ? featuredRuntime.priority : null,
      editorial_featured_slot_type: featuredRuntime.slotType,
      editorial_featured_placement: featuredRuntime.placement,
      editorial_featured_store_id: featuredRuntime.storeId,
      editorial_featured_category: featuredRuntime.category,
      editorial_featured_subcategory: featuredRuntime.subcategory,
      editorial_featured_segment: featuredRuntime.segment,
      editorial_featured_starts_at: featuredRuntime.startsAt || null,
      editorial_featured_ends_at: featuredRuntime.endsAt || null,
      editorial_featured_window_label: featured ? featuredRuntime.windowLabel : null,
      editorial_highlight_color: featured ? featuredRuntime.highlightColor : null,
      // Keep contract values even when inactive; runtime layer decides final active state per request.
      editorial_sponsored: sponsoredRuntime.enabled,
      editorial_sponsored_priority: sponsoredRuntime.priority,
      editorial_sponsored_placement: sponsoredRuntime.placement,
      editorial_sponsored_store_id: sponsoredRuntime.storeId,
      editorial_sponsored_starts_at: sponsoredRuntime.startsAt || null,
      editorial_sponsored_ends_at: sponsoredRuntime.endsAt || null,
      editorial_hide_card: hideCard,
      editorial_explain: [
        ...new Set([
          matchingExplanationBase,
          ...explainReasons,
        ]),
      ],
    };
  });
}

export async function upsertProductEditorialOverride(params: {
  entityKey: string;
  entityKeyType?: string;
  action: "draft" | "override" | "publish";
  payload: Record<string, unknown>;
  adminLockAi?: boolean;
  respectLockedFieldsFromCurrent?: boolean;
  actorUserId?: string | null;
  actorEmail?: string | null;
  idempotencyKey?: string | null;
  correlationId?: string | null;
}): Promise<void> {
  const supabase = getSupabaseAdmin();
  const existing = await loadOverrides([params.entityKey]);
  const row = existing.get(params.entityKey);
  const previousAdminPayload = (row?.admin_override_payload ?? {}) as Record<string, unknown>;
  const previousApprovedPayload = (row?.approved_payload ?? {}) as Record<string, unknown>;
  const previousPayload =
    params.action === "draft"
      ? row?.draft_payload ?? {}
      : params.action === "override"
        ? row?.admin_override_payload ?? {}
        : row?.approved_payload ?? {};

  const previousForLock =
    params.action === "publish" ? previousApprovedPayload : previousAdminPayload;
  const explicitLockFields = toStringSet((params.payload as Record<string, unknown>).locked_fields);
  const inheritedLockFields = toStringSet(previousForLock.locked_fields);
  const lockedFields =
    explicitLockFields.size > 0
      ? new Set<string>([...inheritedLockFields, ...explicitLockFields])
      : inheritedLockFields;
  const normalizedPayload: Record<string, unknown> = {
    ...params.payload,
    ...(lockedFields.size > 0 ? { locked_fields: [...lockedFields] } : {}),
  };
  const featuredValidationErrors = validateFeaturedPlacementPayload(normalizedPayload);
  if (featuredValidationErrors.length > 0) {
    throw new Error(`Featured placement validation failed: ${featuredValidationErrors.join(" ")}`);
  }
  const sponsoredValidationErrors = validateSponsoredPlacementPayload(normalizedPayload);
  if (sponsoredValidationErrors.length > 0) {
    throw new Error(`Sponsored placement validation failed: ${sponsoredValidationErrors.join(" ")}`);
  }
  if (normalizedPayload.featured === true) {
    const entityKeyType = params.entityKeyType ?? row?.entity_key_type ?? "product_family_key";
    const selectOneBy = async (column: "product_family_key" | "comparable_group_key") => {
      return supabase
        .from("offers_raw")
        .select("id")
        .eq(column, params.entityKey)
        .limit(1)
        .maybeSingle();
    };

    const result =
      entityKeyType === "comparable_group_key"
        ? await selectOneBy("comparable_group_key")
        : entityKeyType === "product_family_key"
          ? await selectOneBy("product_family_key")
          : await selectOneBy("product_family_key");

    if (result.error) {
      throw new Error(`Featured placement target lookup failed: ${result.error.message}`);
    }

    if (!result.data && entityKeyType !== "product_family_key" && entityKeyType !== "comparable_group_key") {
      const fallback = await selectOneBy("comparable_group_key");
      if (fallback.error) {
        throw new Error(`Featured placement target lookup failed: ${fallback.error.message}`);
      }
      if (!fallback.data) {
        throw new Error("Featured placement target entity does not exist in offers_raw.");
      }
    } else if (!result.data) {
      throw new Error("Featured placement target entity does not exist in offers_raw.");
    }
  }
  const payloadForWrite =
    params.respectLockedFieldsFromCurrent && lockedFields.size > 0
      ? enforceLockedFields(previousForLock, normalizedPayload, lockedFields)
      : normalizedPayload;
  const auditIdempotencyKey =
    params.idempotencyKey ??
    buildIdempotencyKey("admin:editorial", {
      entityKey: params.entityKey,
      action: params.action,
      payload: payloadForWrite,
      actorUserId: params.actorUserId ?? null,
    });

  if (JSON.stringify(previousPayload ?? {}) === JSON.stringify(payloadForWrite ?? {})) {
    await insertProductEditorialAudit({
      entityKey: params.entityKey,
      action: params.action,
      actorUserId: params.actorUserId ?? null,
      actorEmail: params.actorEmail ?? null,
      previousPayload: previousPayload as Record<string, unknown>,
      nextPayload: payloadForWrite,
      payload: {
        entity_key_type: params.entityKeyType ?? row?.entity_key_type ?? "product_family_key",
        admin_lock_ai: params.adminLockAi ?? row?.admin_lock_ai ?? false,
        locked_fields: [...lockedFields],
      },
      idempotencyKey: auditIdempotencyKey,
      outcome: "noop",
      correlationId: params.correlationId ?? auditIdempotencyKey,
    });
    return;
  }

  const insertPayload: Record<string, unknown> = {
    entity_key: params.entityKey,
    entity_key_type: params.entityKeyType ?? row?.entity_key_type ?? "product_family_key",
    updated_at: new Date().toISOString(),
    updated_by: params.actorUserId ?? null,
    admin_lock_ai:
      params.adminLockAi ?? row?.admin_lock_ai ?? false,
  };

  if (params.action === "draft") {
    insertPayload.draft_payload = payloadForWrite;
  } else if (params.action === "override") {
    insertPayload.admin_override_payload = payloadForWrite;
  } else {
    insertPayload.approved_payload = payloadForWrite;
    insertPayload.published_at = new Date().toISOString();
    insertPayload.published_by = params.actorUserId ?? null;
  }

  const { error } = await supabase
    .from("product_editorial_overrides")
    .upsert(insertPayload, { onConflict: "entity_key" });

  if (error) {
    throw new Error(`product_editorial_overrides upsert failed: ${error.message}`);
  }

  await insertProductEditorialAudit({
    entityKey: params.entityKey,
    action: params.action,
    actorUserId: params.actorUserId ?? null,
    actorEmail: params.actorEmail ?? null,
    previousPayload: previousPayload as Record<string, unknown>,
    nextPayload: payloadForWrite,
    payload: {
      entity_key_type: params.entityKeyType ?? row?.entity_key_type ?? "product_family_key",
      admin_lock_ai: params.adminLockAi ?? row?.admin_lock_ai ?? false,
      locked_fields: [...lockedFields],
    },
    idempotencyKey: auditIdempotencyKey,
    outcome: "applied",
    correlationId: params.correlationId ?? auditIdempotencyKey,
  });
}

export function isProductEditorialAuditConflictTargetUnavailable(error: { message?: unknown }): boolean {
  const message = String(error.message ?? "").toLowerCase();
  return (
    message.includes("idempotency_key") ||
    message.includes("no unique or exclusion constraint matching the on conflict specification")
  );
}

async function insertProductEditorialAudit(params: {
  entityKey: string;
  action: string;
  actorUserId: string | null;
  actorEmail: string | null;
  previousPayload: Record<string, unknown>;
  nextPayload: Record<string, unknown>;
  payload: Record<string, unknown>;
  idempotencyKey: string;
  outcome: "applied" | "noop";
  correlationId: string;
}): Promise<void> {
  const supabase = getSupabaseAdmin();
  let auditInsert = await supabase.from("product_editorial_audit").upsert(
    {
      entity_key: params.entityKey,
      action: params.action,
      actor_user_id: params.actorUserId,
      actor_email: params.actorEmail,
      previous_payload: params.previousPayload,
      next_payload: params.nextPayload,
      payload: params.payload,
      idempotency_key: params.idempotencyKey,
      idempotency_outcome: params.outcome,
    },
    { onConflict: "idempotency_key", ignoreDuplicates: true },
  );
  if (auditInsert.error && isProductEditorialAuditConflictTargetUnavailable(auditInsert.error)) {
    auditInsert = await supabase.from("product_editorial_audit").insert({
      entity_key: params.entityKey,
      action: params.action,
      actor_user_id: params.actorUserId,
      actor_email: params.actorEmail,
      previous_payload: params.previousPayload,
      next_payload: params.nextPayload,
      payload: params.payload,
    });
  }
  if (auditInsert.error) {
    throw new Error(`product_editorial_audit insert failed: ${auditInsert.error.message}`);
  }
  await emitBusinessAuditEvent({
    eventType: "admin.action",
    entityType: "product",
    entityId: params.entityKey,
    actor: {
      type: "admin",
      id: params.actorUserId,
      label: params.actorEmail,
    },
    correlationId: params.correlationId,
    reasonCodes: params.outcome === "noop" ? ["IDEMPOTENT_RETRY_NOOP"] : ["ADMIN_MANUAL_OVERRIDE"],
    before: params.previousPayload,
    after: params.nextPayload,
    payload: {
      source_table: "product_editorial_audit",
      action: params.action,
      ...params.payload,
    },
    idempotencyKey: `business:${params.idempotencyKey}`,
    idempotencyOutcome: params.outcome,
    sideEffects: [
      {
        type: "product_editorial_audit",
        status: params.outcome === "noop" ? "noop" : "triggered",
      },
    ],
  });
}

export async function listProductEditorialHistory(
  entityKey: string,
  limit = 30,
): Promise<ProductEditorialAuditEntry[]> {
  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase
    .from("product_editorial_audit")
    .select("id, entity_key, action, actor_email, previous_payload, next_payload, created_at")
    .eq("entity_key", entityKey)
    .order("created_at", { ascending: false })
    .limit(limit);

  if (error) {
    throw new Error(`product_editorial_audit history failed: ${error.message}`);
  }

  return (data ?? []) as ProductEditorialAuditEntry[];
}

export function diffProductEditorialPayload(
  previousPayload: Record<string, unknown> | null,
  nextPayload: Record<string, unknown> | null,
) {
  const previous = previousPayload ?? {};
  const next = nextPayload ?? {};
  const keys = [...new Set([...Object.keys(previous), ...Object.keys(next)])].sort();
  const changedFields = keys.filter(
    (field) => JSON.stringify(previous[field]) !== JSON.stringify(next[field]),
  );
  return {
    previousPayload: previous,
    nextPayload: next,
    changed: changedFields.length > 0,
    changedFields,
  };
}

export async function rollbackProductEditorialOverride(params: {
  entityKey: string;
  auditId?: string | null;
  actorUserId?: string | null;
  actorEmail?: string | null;
}): Promise<{ restoredPayload: Record<string, unknown> }> {
  const history = await listProductEditorialHistory(params.entityKey, 50);
  const target =
    (params.auditId
      ? history.find((item) => item.id === params.auditId)
      : history.find((item) => item.action === "publish" || item.action === "override")) ??
    null;
  if (!target) {
    throw new Error("No rollback target found");
  }

  const restoredPayload =
    ((target.previous_payload ?? target.next_payload ?? {}) as Record<string, unknown>) ?? {};
  await upsertProductEditorialOverride({
    entityKey: params.entityKey,
    action: "publish",
    payload: restoredPayload,
    actorUserId: params.actorUserId,
    actorEmail: params.actorEmail,
  });
  return { restoredPayload };
}

export async function createMediaAsset(params: {
  assetKey: string;
  fileUrl: string;
  fileType?: string;
  width?: number | null;
  height?: number | null;
  checksum?: string | null;
  actorUserId?: string | null;
}): Promise<MediaAssetRecord> {
  const supabase = getSupabaseAdmin();
  const payload = {
    asset_key: params.assetKey,
    file_url: params.fileUrl,
    file_type: params.fileType ?? "image",
    width: params.width ?? null,
    height: params.height ?? null,
    checksum: params.checksum ?? null,
    created_by: params.actorUserId ?? null,
  };
  const existing = await supabase
    .from("media_library")
    .select("id, asset_key, file_url, file_type, width, height, checksum, created_at")
    .eq("asset_key", params.assetKey)
    .maybeSingle();
  if (existing.error) {
    throw new Error(`media_library lookup failed: ${existing.error.message}`);
  }
  const result =
    existing.data?.id != null
      ? await supabase
          .from("media_library")
          .update(payload)
          .eq("id", existing.data.id)
          .select("id, asset_key, file_url, file_type, width, height, checksum, created_at")
          .single()
      : await supabase
          .from("media_library")
          .insert(payload)
          .select("id, asset_key, file_url, file_type, width, height, checksum, created_at")
          .single();
  if (result.error || !result.data) {
    throw new Error(`media_library upsert failed: ${result.error?.message ?? "unknown"}`);
  }
  const row = result.data as MediaLibraryRow;
  return {
    id: row.id,
    assetKey: row.asset_key,
    fileUrl: row.file_url,
    fileType: row.file_type,
    width: row.width,
    height: row.height,
    checksum: row.checksum,
    createdAt: row.created_at,
  };
}

export async function upsertAssetAssignment(params: {
  entityType: string;
  entityKey: string;
  surface?: string;
  assetId?: number | null;
  assetUrl?: string | null;
  isHidden?: boolean;
  isLocked?: boolean;
  workflowState?: "draft" | "pending_review" | "approved" | "published" | "rejected" | "rolled_back";
  actorUserId?: string | null;
  actorEmail?: string | null;
  action?: string;
}): Promise<void> {
  const supabase = getSupabaseAdmin();
  const surface = params.surface ?? "product_image";
  const existing = await supabase
    .from("entity_asset_assignments")
    .select("entity_type, entity_key, surface, asset_id, asset_url, is_hidden, is_locked, workflow_state, published_at, updated_at")
    .eq("entity_type", params.entityType)
    .eq("entity_key", params.entityKey)
    .eq("surface", surface)
    .maybeSingle();
  if (existing.error) {
    throw new Error(`entity_asset_assignments lookup failed: ${existing.error.message}`);
  }
  const previous = (existing.data ?? null) as AssetAssignmentRow | null;
  const nextWorkflow = params.workflowState ?? previous?.workflow_state ?? "draft";
  const nextPayload = {
    entity_type: params.entityType,
    entity_key: params.entityKey,
    surface,
    asset_id: params.assetId ?? previous?.asset_id ?? null,
    asset_url: params.assetUrl ?? previous?.asset_url ?? null,
    is_hidden: params.isHidden ?? previous?.is_hidden ?? false,
    is_locked: params.isLocked ?? previous?.is_locked ?? false,
    workflow_state: nextWorkflow,
    published_at:
      nextWorkflow === "published"
        ? new Date().toISOString()
        : previous?.published_at ?? null,
    published_by: nextWorkflow === "published" ? params.actorUserId ?? null : null,
    updated_at: new Date().toISOString(),
    updated_by: params.actorUserId ?? null,
  };
  const upsert = await supabase
    .from("entity_asset_assignments")
    .upsert(nextPayload, { onConflict: "entity_type,entity_key,surface" });
  if (upsert.error) {
    throw new Error(`entity_asset_assignments upsert failed: ${upsert.error.message}`);
  }
  const auditInsert = await supabase.from("entity_asset_assignment_audit").insert({
    entity_type: params.entityType,
    entity_key: params.entityKey,
    surface,
    action: params.action ?? "upsert",
    actor_user_id: params.actorUserId ?? null,
    actor_email: params.actorEmail ?? null,
    previous_payload: previous ?? {},
    next_payload: nextPayload,
  });
  if (auditInsert.error) {
    throw new Error(`entity_asset_assignment_audit insert failed: ${auditInsert.error.message}`);
  }
}

export async function getAssetAssignment(params: {
  entityType: string;
  entityKey: string;
  surface?: string;
}): Promise<AssetAssignmentRow | null> {
  const supabase = getSupabaseAdmin();
  const result = await supabase
    .from("entity_asset_assignments")
    .select("entity_type, entity_key, surface, asset_id, asset_url, is_hidden, is_locked, workflow_state, published_at, updated_at")
    .eq("entity_type", params.entityType)
    .eq("entity_key", params.entityKey)
    .eq("surface", params.surface ?? "product_image")
    .maybeSingle();
  if (result.error) {
    throw new Error(`entity_asset_assignments read failed: ${result.error.message}`);
  }
  return (result.data ?? null) as AssetAssignmentRow | null;
}

export async function listAssetAssignmentAudit(params: {
  entityType: string;
  entityKey: string;
  surface?: string;
  limit?: number;
}) {
  const supabase = getSupabaseAdmin();
  const result = await supabase
    .from("entity_asset_assignment_audit")
    .select("id, entity_type, entity_key, surface, action, actor_email, previous_payload, next_payload, created_at")
    .eq("entity_type", params.entityType)
    .eq("entity_key", params.entityKey)
    .eq("surface", params.surface ?? "product_image")
    .order("created_at", { ascending: false })
    .limit(params.limit ?? 20);
  if (result.error) {
    throw new Error(`entity_asset_assignment_audit read failed: ${result.error.message}`);
  }
  return result.data ?? [];
}

export async function setEntityWorkflowState(params: {
  entityType: string;
  entityKey: string;
  state: "draft" | "pending_review" | "approved" | "published" | "rejected" | "rolled_back";
  payload?: Record<string, unknown>;
  actorUserId?: string | null;
  actorEmail?: string | null;
  action?: string;
}): Promise<void> {
  const supabase = getSupabaseAdmin();
  const existing = await supabase
    .from("entity_workflow_states")
    .select("state, payload")
    .eq("entity_type", params.entityType)
    .eq("entity_key", params.entityKey)
    .maybeSingle();
  if (existing.error) {
    throw new Error(`entity_workflow_states lookup failed: ${existing.error.message}`);
  }
  const previousState = (existing.data?.state as string | undefined) ?? null;
  const upsert = await supabase.from("entity_workflow_states").upsert(
    {
      entity_type: params.entityType,
      entity_key: params.entityKey,
      state: params.state,
      payload: params.payload ?? {},
      updated_at: new Date().toISOString(),
      updated_by: params.actorUserId ?? null,
    },
    { onConflict: "entity_type,entity_key" },
  );
  if (upsert.error) {
    throw new Error(`entity_workflow_states upsert failed: ${upsert.error.message}`);
  }
  const audit = await supabase.from("entity_workflow_audit").insert({
    entity_type: params.entityType,
    entity_key: params.entityKey,
    action: params.action ?? "set_state",
    previous_state: previousState,
    next_state: params.state,
    actor_user_id: params.actorUserId ?? null,
    actor_email: params.actorEmail ?? null,
    payload: params.payload ?? {},
  });
  if (audit.error) {
    throw new Error(`entity_workflow_audit insert failed: ${audit.error.message}`);
  }
}

export async function listEntityWorkflowHistory(params: {
  entityType: string;
  entityKey: string;
  limit?: number;
}) {
  const supabase = getSupabaseAdmin();
  const result = await supabase
    .from("entity_workflow_audit")
    .select("id, entity_type, entity_key, action, previous_state, next_state, actor_email, payload, created_at")
    .eq("entity_type", params.entityType)
    .eq("entity_key", params.entityKey)
    .order("created_at", { ascending: false })
    .limit(params.limit ?? 30);
  if (result.error) {
    throw new Error(`entity_workflow_audit read failed: ${result.error.message}`);
  }
  return result.data ?? [];
}

export async function recordEditorialRuntimeEvent(params: {
  runId?: string | null;
  entityType?: string;
  entityKey: string;
  sectionKey?: string | null;
  campaignId?: string | null;
  experimentId?: string | null;
  variant?: string | null;
  eventType:
    | "impression"
    | "click"
    | "cta_click"
    | "detail_open"
    | "add_to_cart"
    | "watchlist_add"
    | "export"
    | "share"
    | "planner_accept"
    | "long_dwell";
  happenedAt?: string | null;
  payload?: Record<string, unknown>;
  idempotencyKey?: string | null;
}): Promise<void> {
  // Runtime analytics are nonessential. Keep writes shed by default while the
  // production database is IO-constrained; set SUPABASE_SHED_RUNTIME_WRITES=0
  // only after sustained DB health is verified.
  if (process.env.SUPABASE_SHED_RUNTIME_WRITES !== "0") return;

  const supabase = getSupabaseAdmin();
  const payload = params.payload ?? {};
  const idempotencyKey =
    params.idempotencyKey ??
    (typeof payload.idempotency_key === "string" ? payload.idempotency_key : null);
  const row = {
    run_id: params.runId ?? null,
    entity_type: params.entityType ?? "product",
    entity_key: params.entityKey,
    section_key: params.sectionKey ?? null,
    campaign_id: params.campaignId ?? null,
    experiment_id: params.experimentId ?? null,
    variant: params.variant ?? null,
    event_type: params.eventType,
    happened_at: params.happenedAt ?? new Date().toISOString(),
    payload,
    idempotency_key: idempotencyKey,
  };
  let insert = await supabase.from("editorial_runtime_events").upsert(row, {
    onConflict: "idempotency_key",
    ignoreDuplicates: true,
  });
  if (insert.error && String(insert.error.message ?? "").includes("idempotency_key")) {
    const legacyRow = { ...row };
    delete (legacyRow as Partial<typeof row>).idempotency_key;
    insert = await supabase.from("editorial_runtime_events").insert(legacyRow);
  }
  if (insert.error) {
    throw new Error(`editorial_runtime_events insert failed: ${insert.error.message}`);
  }
}

export async function getEditorialBeforeAfterMetrics(params: {
  baselineFrom: string;
  baselineTo: string;
  currentFrom: string;
  currentTo: string;
  runId?: string | null;
}) {
  const supabase = getSupabaseAdmin();
  const result = await supabase
    .from("editorial_runtime_events")
    .select("entity_key, section_key, campaign_id, experiment_id, variant, event_type, happened_at")
    .gte("happened_at", params.baselineFrom)
    .lte("happened_at", params.currentTo)
    .order("happened_at", { ascending: true });
  if (result.error) {
    throw new Error(`editorial_runtime_events read failed: ${result.error.message}`);
  }
  const rows = (result.data ?? []) as Array<Record<string, string | null>>;
  const isInWindow = (value: string | null, from: string, to: string) =>
    Boolean(value && value >= from && value <= to);
  const normalize = (window: "baseline" | "current", predicate: (row: Record<string, string | null>) => boolean) => {
    const filtered = rows.filter((row) => {
      if (params.runId && row.payload && typeof row.payload === "object") {
        // payload is not present in current select; keep hook for future extension
      }
      return predicate(row);
    });
    const byType: Record<string, number> = {};
    for (const row of filtered) {
      const key = String(row.event_type ?? "unknown");
      byType[key] = (byType[key] ?? 0) + 1;
    }
    const impressions = byType.impression ?? 0;
    const clicks = (byType.click ?? 0) + (byType.cta_click ?? 0);
    const ctr = impressions > 0 ? clicks / impressions : 0;
    return { window, count: filtered.length, byType, ctr };
  };
  const baseline = normalize("baseline", (row) =>
    isInWindow(String(row.happened_at ?? null), params.baselineFrom, params.baselineTo),
  );
  const current = normalize("current", (row) =>
    isInWindow(String(row.happened_at ?? null), params.currentFrom, params.currentTo),
  );
  return {
    baseline,
    current,
    delta: {
      count: current.count - baseline.count,
      ctr: current.ctr - baseline.ctr,
      click: (current.byType.click ?? 0) - (baseline.byType.click ?? 0),
      cta_click: (current.byType.cta_click ?? 0) - (baseline.byType.cta_click ?? 0),
      add_to_cart: (current.byType.add_to_cart ?? 0) - (baseline.byType.add_to_cart ?? 0),
      watchlist_add: (current.byType.watchlist_add ?? 0) - (baseline.byType.watchlist_add ?? 0),
    },
  };
}

export async function resolveEditorialImportConflict(params: {
  queueItemId: string;
  entityKey?: string | null;
  resolution: "keep_override" | "accept_import";
  actorUserId?: string | null;
  actorEmail?: string | null;
}): Promise<{ entityKey: string; resolution: string; queueItemId: string }> {
  const supabase = getSupabaseAdmin();
  const queueRow = await supabase
    .from("admin_review_queue")
    .select("queue_item_id, queue_type, extracted_name, product_family_key, comparable_group_key")
    .eq("queue_item_id", params.queueItemId)
    .eq("queue_type", "override_import_conflict")
    .maybeSingle();

  if (queueRow.error) {
    throw new Error(`admin_review_queue conflict lookup failed: ${queueRow.error.message}`);
  }
  if (!queueRow.data && params.resolution === "keep_override" && params.entityKey) {
    await upsertProductEditorialOverride({
      entityKey: params.entityKey,
      action: "override",
      payload: {
        conflict_resolution: "keep_override",
        resolved_queue_item_id: params.queueItemId,
        conflict_note: "Queue item already resolved or expired.",
      },
      respectLockedFieldsFromCurrent: true,
      actorUserId: params.actorUserId,
      actorEmail: params.actorEmail,
    });
    return {
      entityKey: params.entityKey,
      resolution: params.resolution,
      queueItemId: params.queueItemId,
    };
  }
  if (!queueRow.data) {
    throw new Error("Conflict item not found. Refresh review queue and try again.");
  }

  const entityKey =
    params.entityKey ??
    queueRow.data.product_family_key ??
    queueRow.data.comparable_group_key ??
    null;
  if (!entityKey) {
    throw new Error("Conflict item has no entity key");
  }

  if (params.resolution === "keep_override") {
    await upsertProductEditorialOverride({
      entityKey,
      action: "override",
      payload: {
        conflict_resolution: "keep_override",
        resolved_queue_item_id: params.queueItemId,
      },
      respectLockedFieldsFromCurrent: true,
      actorUserId: params.actorUserId,
      actorEmail: params.actorEmail,
    });
    return {
      entityKey,
      resolution: params.resolution,
      queueItemId: params.queueItemId,
    };
  }

  const rawConflictSelect = "id, extracted_name";
  const rawByFamily =
    queueRow.data.product_family_key == null
      ? { data: null, error: null }
      : await supabase
          .from("offers_raw")
          .select(rawConflictSelect)
          .eq("product_family_key", queueRow.data.product_family_key)
          .order("id", { ascending: false })
          .limit(1)
          .maybeSingle();
  const rawByGroup =
    rawByFamily.data != null || queueRow.data.comparable_group_key == null
      ? { data: null, error: null }
      : await supabase
          .from("offers_raw")
          .select(rawConflictSelect)
          .eq("comparable_group_key", queueRow.data.comparable_group_key)
          .order("id", { ascending: false })
          .limit(1)
          .maybeSingle();
  const rawByQueueId =
    rawByFamily.data != null || rawByGroup.data != null || !Number.isFinite(Number(params.queueItemId))
      ? { data: null, error: null }
      : await supabase
          .from("offers_raw")
          .select(rawConflictSelect)
          .eq("id", Number(params.queueItemId))
          .maybeSingle();

  const rawRow =
    rawByFamily.data != null
      ? rawByFamily
      : rawByGroup.data != null
        ? rawByGroup
        : rawByQueueId;
  if (rawRow.error) {
    throw new Error(`offers_raw lookup failed: ${rawRow.error.message}`);
  }

  const rawConflictData = (rawRow.data ?? null) as RawConflictLookupRow | null;

  const existing = await loadOverrides([entityKey]);
  const current = existing.get(entityKey);
  const currentPayload = (current?.admin_override_payload ?? current?.approved_payload ?? {}) as Record<string, unknown>;
  const nextPayload: Record<string, unknown> = {
    ...currentPayload,
    title:
      rawConflictData?.extracted_name ??
      queueRow.data.extracted_name ??
      (typeof currentPayload.title === "string" ? currentPayload.title : "") ??
      "",
    conflict_resolution: "accept_import",
    resolved_queue_item_id: params.queueItemId,
  };

  await upsertProductEditorialOverride({
    entityKey,
    action: "override",
    payload: nextPayload,
    respectLockedFieldsFromCurrent: true,
    actorUserId: params.actorUserId,
    actorEmail: params.actorEmail,
  });

  return {
    entityKey,
    resolution: params.resolution,
    queueItemId: params.queueItemId,
  };
}

export async function upsertProductTermRule(params: {
  canonicalTerm: string;
  term: string;
  ruleType: "synonym" | "negative_alias" | "search_keyword";
  explanation?: string | null;
  actorUserId?: string | null;
}): Promise<void> {
  const supabase = getSupabaseAdmin();
  const existing = await supabase
    .from("product_term_rules")
    .select("id")
    .eq("canonical_term", params.canonicalTerm)
    .eq("term", params.term)
    .eq("rule_type", params.ruleType)
    .maybeSingle();

  if (existing.error) {
    throw new Error(`product_term_rules lookup failed: ${existing.error.message}`);
  }

  const payload = {
    canonical_term: params.canonicalTerm,
    term: params.term,
    rule_type: params.ruleType,
    explanation: params.explanation ?? null,
    enabled: true,
    updated_at: new Date().toISOString(),
    updated_by: params.actorUserId ?? null,
    published_at: new Date().toISOString(),
    published_by: params.actorUserId ?? null,
  };

  const result =
    existing.data?.id != null
      ? await supabase.from("product_term_rules").update(payload).eq("id", existing.data.id)
      : await supabase.from("product_term_rules").insert(payload);

  if (result.error) {
    throw new Error(`product_term_rules upsert failed: ${result.error.message}`);
  }
}

export async function upsertProductMatchingRule(params: {
  leftTerm: string;
  rightTerm: string;
  polarity: "positive" | "negative";
  explanation: string;
  adminOverride?: boolean;
  actorUserId?: string | null;
}): Promise<void> {
  const supabase = getSupabaseAdmin();
  const existing = await supabase
    .from("product_matching_rules")
    .select("id")
    .eq("left_term", params.leftTerm)
    .eq("right_term", params.rightTerm)
    .eq("polarity", params.polarity)
    .maybeSingle();

  if (existing.error) {
    throw new Error(`product_matching_rules lookup failed: ${existing.error.message}`);
  }

  const payload = {
    left_term: params.leftTerm,
    right_term: params.rightTerm,
    polarity: params.polarity,
    explanation: params.explanation,
    enabled: true,
    admin_override: params.adminOverride ?? false,
    updated_at: new Date().toISOString(),
    updated_by: params.actorUserId ?? null,
    published_at: new Date().toISOString(),
    published_by: params.actorUserId ?? null,
  };

  const result =
    existing.data?.id != null
      ? await supabase
          .from("product_matching_rules")
          .update(payload)
          .eq("id", existing.data.id)
      : await supabase.from("product_matching_rules").insert(payload);

  if (result.error) {
    throw new Error(`product_matching_rules upsert failed: ${result.error.message}`);
  }
}

function getReviewQueueEntityKey(item: EditorialReviewQueueItem): string | null {
  return (
    nonEmptyString(item.product_family_key) ??
    nonEmptyString(item.comparable_group_key) ??
    null
  );
}

function isResolvedImportConflict(
  item: EditorialReviewQueueItem,
  overrides: Map<string, ProductOverrideRow>,
): boolean {
  if (item.queue_type !== "override_import_conflict") return false;

  const entityKey = getReviewQueueEntityKey(item);
  if (!entityKey) return false;

  const row = overrides.get(entityKey);
  const payload = (row?.admin_override_payload ??
    row?.approved_payload ??
    {}) as Record<string, unknown>;
  const resolvedQueueItemId = nonEmptyString(payload.resolved_queue_item_id);
  const conflictResolution = nonEmptyString(payload.conflict_resolution);

  return (
    resolvedQueueItemId === item.queue_item_id &&
    (conflictResolution === "keep_override" ||
      conflictResolution === "accept_import")
  );
}

async function filterResolvedReviewQueueItems(
  rows: EditorialReviewQueueItem[],
): Promise<EditorialReviewQueueItem[]> {
  const conflictRows = rows.filter(
    (item) => item.queue_type === "override_import_conflict",
  );
  if (conflictRows.length === 0) return rows;

  const overrides = await loadOverrides(
    conflictRows
      .map((item) => getReviewQueueEntityKey(item))
      .filter((value): value is string => Boolean(value)),
  );

  return rows.filter((item) => !isResolvedImportConflict(item, overrides));
}

export async function loadReviewQueue(
  queueType?: string,
): Promise<EditorialReviewQueueItem[]> {
  const supabase = getSupabaseAdmin();
  let query = supabase
    .from("admin_review_queue")
    .select("*")
    .order("generated_at", { ascending: false })
    .limit(200);

  if (queueType) {
    query = query.eq("queue_type", queueType);
  }

  const { data, error } = await query;
  if (error) {
    throw new Error(`admin_review_queue load failed: ${error.message}`);
  }

  return filterResolvedReviewQueueItems(
    ((data ?? []) as EditorialReviewQueueItem[]).map((item) => ({
      ...item,
      detail:
        item.detail && typeof item.detail === "object"
          ? (item.detail as Record<string, unknown>)
          : null,
    })),
  );
}

export async function searchEditorialRecords(queryText: string) {
  const query = queryText.trim();
  if (!query) return [];

  const supabase = getSupabaseAdmin();
  const [contentRows, overrideRows, termRows, matchingRows, reviewRows, mediaRows] = await Promise.all([
    supabase
      .from("content_entries")
      .select("content_key, default_value, approved_value")
      .or(`content_key.ilike.%${query}%,default_value.ilike.%${query}%,approved_value.ilike.%${query}%`)
      .limit(10),
    supabase
      .from("product_editorial_overrides")
      .select("entity_key, approved_payload, admin_override_payload")
      .limit(200),
    supabase
      .from("product_term_rules")
      .select("canonical_term, term, rule_type")
      .or(`canonical_term.ilike.%${query}%,term.ilike.%${query}%`)
      .limit(10),
    supabase
      .from("product_matching_rules")
      .select("left_term, right_term, polarity")
      .or(`left_term.ilike.%${query}%,right_term.ilike.%${query}%`)
      .limit(10),
    supabase
      .from("admin_review_queue")
      .select("queue_item_id, queue_type, extracted_name, product_family_key")
      .or(`queue_type.ilike.%${query}%,extracted_name.ilike.%${query}%`)
      .limit(10),
    supabase
      .from("media_library")
      .select("id, asset_key, file_url, file_type")
      .or(`asset_key.ilike.%${query}%,file_url.ilike.%${query}%`)
      .limit(10),
  ]);

  const filteredOverrideRows = ((overrideRows.data ?? []) as Array<Record<string, unknown>>)
    .filter((item) => {
      const entityKey = String(item.entity_key ?? "");
      const payload =
        (item.admin_override_payload as Record<string, unknown> | null) ??
        (item.approved_payload as Record<string, unknown> | null) ??
        {};
      const payloadText = JSON.stringify(payload).toLowerCase();
      const q = query.toLowerCase();
      const campaignHit =
        q.includes("campaign") &&
        (payload.campaign_name != null ||
          payload.campaign_starts_at != null ||
          payload.campaign_ends_at != null);
      const experimentHit =
        q.includes("experiment") &&
        (payload.experiment_id != null || payload.experiment_enabled === true);
      const sectionHit = q.includes("section") && payload.section_key != null;
      return (
        entityKey.toLowerCase().includes(q) ||
        payloadText.includes(q) ||
        campaignHit ||
        experimentHit ||
        sectionHit
      );
    });

  const overrideDerived = filteredOverrideRows
    .flatMap((item) => {
      const entityKey = String(item.entity_key ?? "");
      const payload =
        (item.admin_override_payload as Record<string, unknown> | null) ??
        (item.approved_payload as Record<string, unknown> | null) ??
        {};
      const rows: Array<Record<string, unknown>> = [];
      if (typeof payload.section_key === "string") {
        rows.push({
          kind: "section",
          label: `${payload.section_key}`,
          detail: { entityKey },
        });
      }
      if (payload.experiment_enabled === true || payload.experiment_id != null) {
        rows.push({
          kind: "experiment",
          label: String(payload.experiment_id ?? entityKey),
          detail: { entityKey, enabled: payload.experiment_enabled === true },
        });
      }
      if (
        payload.campaign_starts_at != null ||
        payload.campaign_ends_at != null ||
        payload.campaign_name != null
      ) {
        rows.push({
          kind: "campaign",
          label: String(payload.campaign_name ?? entityKey),
          detail: {
            entityKey,
            startsAt: payload.campaign_starts_at ?? null,
            endsAt: payload.campaign_ends_at ?? null,
          },
        });
      }
      if (typeof payload.image_url === "string" && payload.image_url.trim() !== "") {
        rows.push({
          kind: "asset",
          label: payload.image_url.trim(),
          detail: { entityKey },
        });
      }
      return rows;
    });

  return [
    ...((contentRows.data ?? []).map((item) => ({
      kind: "content",
      label: item.content_key,
      detail: item.approved_value ?? item.default_value ?? "",
    })) as Array<Record<string, unknown>>),
    ...filteredOverrideRows.map((item) => ({
      kind: "product",
      label: item.entity_key,
      detail: item.admin_override_payload ?? item.approved_payload ?? {},
    })),
    ...((termRows.data ?? []).map((item) => ({
      kind: "alias",
      label: `${item.term} -> ${item.canonical_term}`,
      detail: item.rule_type,
    })) as Array<Record<string, unknown>>),
    ...((matchingRows.data ?? []).map((item) => ({
      kind: "matching",
      label: `${item.left_term} / ${item.right_term}`,
      detail: item.polarity,
    })) as Array<Record<string, unknown>>),
    ...((reviewRows.data ?? []).map((item) => ({
      kind: "review",
      label: `${item.queue_type} #${item.queue_item_id}`,
      detail: item.extracted_name ?? item.product_family_key ?? "",
    })) as Array<Record<string, unknown>>),
    ...((mediaRows.data ?? []).map((item) => ({
      kind: "asset",
      label: String(item.asset_key),
      detail: {
        id: item.id,
        file_url: item.file_url,
        file_type: item.file_type,
      },
    })) as Array<Record<string, unknown>>),
    ...overrideDerived,
  ];
}
