import { buildOfferPresentationModel, type OfferPresentationModel } from "@/lib/buildOfferPresentationModel";
import { coerceSponsoredRouteExtension } from "@/lib/bod99SponsoredTransparency";
import { calculateCrossStoreDelta, normalizeOfferPrice } from "@/lib/crossStorePriceNormalization";
import type { OfferRow } from "@/lib/offerDisplay";
import { resolvePromotionExpiry } from "@/lib/promotionExpiry";

export const OFFER_ROUTE_DTO_CONTRACT_VERSION = "offer-route-dto.v1";

export type OfferRouteMode =
  | "homepage"
  | "prehled"
  | "planner"
  | "watchlist"
  | "compare"
  | "admin"
  | "export"
  | "ai_homepage"
  | "sponsored"
  | "import_review";

export type SourceStatus = "original" | "override" | "inferred" | "calculated" | "fallback" | "unknown";

export type DataSourceStatus = {
  source_status: SourceStatus;
  source_type: string | null;
  price_source: string | null;
  title_source: string | null;
  image_source: string | null;
  confidence: number | null;
  fallback_reason: string | null;
  degraded: boolean;
  metadata_keys: string[];
};

export type OfferCardViewModel = {
  title: string;
  href: string;
  image_url: string | null;
  image_fallback_url: string | null;
  store: string;
  store_id: string | null;
  brand: string | null;
  brand_type: string | null;
  category: string | null;
  subcategory: string | null;
  price_current: number | null;
  price_before: number | null;
  price_loyalty: number | null;
  price_sale: number | null;
  effective_unit_price: number | null;
  effective_unit: string | null;
  price_label: string;
  savings: number | null;
  savings_percent: number | null;
  promo_badge: string | null;
  promo_badge_type: string | null;
  promo_badge_confidence: number | null;
  promo_badge_source: string | null;
  promo_badge_reason_codes: string[];
  valid_from: string | null;
  valid_to: string | null;
  urgency_state: string | null;
  urgency_badge_label: string | null;
  urgency_score_component: number;
  expiry_source_type: string | null;
  expiry_confidence: number | null;
  effective_valid_to: string | null;
  source_metadata: OfferRow["editorial_source_metadata"] | null;
};

export type OfferRouteDTO = {
  contract_version: typeof OFFER_ROUTE_DTO_CONTRACT_VERSION;
  id: string;
  card: OfferCardViewModel;
  data_source_status: DataSourceStatus;
  source_status: DataSourceStatus;
  route_mode: OfferRouteMode;
  fallback_mode: string | null;
  audit_flags: string[];
  extensions: {
    admin: Record<string, unknown> | null;
    export: Record<string, unknown> | null;
    sponsored: Record<string, unknown> | null;
    compare: Record<string, unknown> | null;
    planner: Record<string, unknown> | null;
    watchlist: Record<string, unknown> | null;
    import_review: Record<string, unknown> | null;
  };
};

export type OfferRouteDTOContext = {
  routeMode: OfferRouteMode;
  preparedPresentation?: OfferPresentationModel;
  preparedCard?: OfferCardViewModel;
  fallbackMode?: string | null;
  auditFlags?: string[];
  admin?: Record<string, unknown> | null;
  export?: Record<string, unknown> | null;
  sponsored?: Record<string, unknown> | null;
  compare?: Record<string, unknown> | null;
  planner?: Record<string, unknown> | null;
  watchlist?: Record<string, unknown> | null;
  importReview?: Record<string, unknown> | null;
  todayYmd?: string;
};

export type OfferRouteDTOError = {
  contract_version: typeof OFFER_ROUTE_DTO_CONTRACT_VERSION;
  ok: false;
  error: {
    code: string;
    message: string;
    route_mode: OfferRouteMode;
    fallback_mode: string | null;
    degraded: boolean;
    audit_flags: string[];
  };
};

function numberOrNull(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string" && value.trim()) {
    const parsed = Number(value.trim().replace(",", "."));
    if (Number.isFinite(parsed)) return parsed;
  }
  return null;
}

function stringOrNull(value: unknown): string | null {
  if (typeof value !== "string" && typeof value !== "number") return null;
  const trimmed = String(value).trim();
  return trimmed ? trimmed : null;
}

function normalizeStatus(value: unknown): SourceStatus {
  const raw = String(value ?? "").trim();
  if (
    raw === "original" ||
    raw === "override" ||
    raw === "inferred" ||
    raw === "calculated" ||
    raw === "fallback"
  ) {
    return raw;
  }
  return "unknown";
}

function metadataConfidence(offer: OfferRow): number | null {
  const values = Object.values(offer.editorial_source_metadata ?? {})
    .map((entry) => numberOrNull(entry?.confidence))
    .filter((value): value is number => value != null);
  if (values.length === 0) return null;
  return Number((values.reduce((sum, value) => sum + value, 0) / values.length).toFixed(3));
}

export function resolveOfferDataSourceStatus(
  offer: OfferRow,
  fallbackMode: string | null = null,
): DataSourceStatus {
  const metadata = offer.editorial_source_metadata ?? {};
  const priceMeta = metadata.price_total;
  const titleMeta = metadata.title;
  const imageMeta = metadata.image ?? metadata.image_url;
  const sourceStatus = normalizeStatus(
    priceMeta?.source ?? titleMeta?.source ?? imageMeta?.source ?? offer.price_total_type,
  );
  const confidence = numberOrNull(priceMeta?.confidence) ?? metadataConfidence(offer);
  const auditText = [
    fallbackMode,
    offer.review_status,
    offer.review_reason,
    offer.pipeline_note,
    offer.price_total_type,
  ]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();

  return {
    source_status: sourceStatus,
    source_type: stringOrNull(offer.source_type ?? offer.source_table),
    price_source: stringOrNull(priceMeta?.source ?? offer.price_total_type),
    title_source: stringOrNull(titleMeta?.source),
    image_source: stringOrNull(imageMeta?.source ?? offer.display_image_source_type),
    confidence,
    fallback_reason: fallbackMode,
    degraded:
      Boolean(fallbackMode) ||
      sourceStatus === "fallback" ||
      sourceStatus === "inferred" ||
      auditText.includes("degraded") ||
      auditText.includes("fallback") ||
      auditText.includes("low_confidence"),
    metadata_keys: Object.keys(metadata).sort(),
  };
}

function cardFromPresentation(
  offer: OfferRow,
  presentation: OfferPresentationModel,
  context: OfferRouteDTOContext,
): OfferCardViewModel {
  const urgency = resolvePromotionExpiry(offer, { todayYmd: context.todayYmd });
  return {
    title: presentation.title,
    href: presentation.detailHref,
    image_url: presentation.hideImage ? null : presentation.imageUrl,
    image_fallback_url: stringOrNull(offer.card_image_fallback_url),
    store: presentation.store,
    store_id: offer.store_id != null ? String(offer.store_id) : null,
    brand: stringOrNull(offer.brand),
    brand_type: presentation.brandType,
    category: stringOrNull(offer.category),
    subcategory: stringOrNull(offer.subcategory),
    price_current: presentation.currentPrice,
    price_before: presentation.originalPrice,
    price_loyalty: presentation.loyaltyPrice,
    price_sale: presentation.salePrice,
    effective_unit_price: presentation.unitPriceValue,
    effective_unit: presentation.unitPriceUnit,
    price_label: presentation.priceLabel,
    savings: presentation.savings,
    savings_percent: presentation.savingsPercent,
    promo_badge: presentation.promoBadge || null,
    promo_badge_type: presentation.promoBadgeType,
    promo_badge_confidence: presentation.promoBadgeConfidence,
    promo_badge_source: presentation.promoBadgeSource,
    promo_badge_reason_codes: presentation.promoBadgeReasonCodes,
    valid_from: presentation.validFromRaw ?? offer.valid_from ?? null,
    valid_to: presentation.validToRaw ?? offer.valid_to ?? null,
    urgency_state: urgency.state,
    urgency_badge_label: urgency.badgeLabel,
    urgency_score_component: urgency.scoreComponent,
    expiry_source_type: urgency.sourceType,
    expiry_confidence: urgency.confidence,
    effective_valid_to: urgency.effectiveValidTo,
    source_metadata: offer.editorial_source_metadata ?? null,
  };
}

export function serializeOfferRouteDTO(
  offer: OfferRow,
  context: OfferRouteDTOContext,
): OfferRouteDTO {
  const presentation = context.preparedCard
    ? null
    : context.preparedPresentation ?? buildOfferPresentationModel(offer);
  const fallbackMode = context.fallbackMode ?? null;
  const status = resolveOfferDataSourceStatus(offer, fallbackMode);

  return validateOfferRouteDTO({
    contract_version: OFFER_ROUTE_DTO_CONTRACT_VERSION,
    id: String(offer.id),
    card: context.preparedCard ?? cardFromPresentation(offer, presentation as OfferPresentationModel, context),
    data_source_status: status,
    source_status: status,
    route_mode: context.routeMode,
    fallback_mode: fallbackMode,
    audit_flags: [...(context.auditFlags ?? [])],
    extensions: {
      admin: context.admin ?? null,
      export: context.export ?? null,
      sponsored: coerceSponsoredRouteExtension(offer, context.sponsored ?? undefined),
      compare: context.compare ?? null,
      planner: context.planner ?? null,
      watchlist: context.watchlist ?? null,
      import_review: context.importReview ?? null,
    },
  });
}

export function serializeOfferRouteDTOs(
  offers: OfferRow[],
  context: OfferRouteDTOContext,
): OfferRouteDTO[] {
  return offers.map((offer) => serializeOfferRouteDTO(offer, context));
}

export function serializeOfferRouteErrorDTO(
  routeMode: OfferRouteMode,
  code: string,
  message: string,
  options: { fallbackMode?: string | null; auditFlags?: string[]; degraded?: boolean } = {},
): OfferRouteDTOError {
  return {
    contract_version: OFFER_ROUTE_DTO_CONTRACT_VERSION,
    ok: false,
    error: {
      code,
      message,
      route_mode: routeMode,
      fallback_mode: options.fallbackMode ?? null,
      degraded: options.degraded ?? true,
      audit_flags: [...(options.auditFlags ?? [])],
    },
  };
}

function assertObject(value: unknown, path: string): asserts value is Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new Error(`OfferRouteDTO validation failed: ${path} must be an object`);
  }
}

function assertString(value: unknown, path: string): void {
  if (typeof value !== "string") {
    throw new Error(`OfferRouteDTO validation failed: ${path} must be a string`);
  }
}

function assertNullableNumber(value: unknown, path: string): void {
  if (value !== null && (typeof value !== "number" || !Number.isFinite(value))) {
    throw new Error(`OfferRouteDTO validation failed: ${path} must be number|null`);
  }
}

function assertNullableString(value: unknown, path: string): void {
  if (value !== null && typeof value !== "string") {
    throw new Error(`OfferRouteDTO validation failed: ${path} must be string|null`);
  }
}

export function validateOfferRouteDTO(value: unknown): OfferRouteDTO {
  assertObject(value, "dto");
  if (value.contract_version !== OFFER_ROUTE_DTO_CONTRACT_VERSION) {
    throw new Error("OfferRouteDTO validation failed: unsupported contract_version");
  }
  assertString(value.id, "id");
  assertString(value.route_mode, "route_mode");
  assertNullableString(value.fallback_mode, "fallback_mode");
  if (!Array.isArray(value.audit_flags) || !value.audit_flags.every((item) => typeof item === "string")) {
    throw new Error("OfferRouteDTO validation failed: audit_flags must be string[]");
  }

  assertObject(value.card, "card");
  for (const key of ["title", "href", "store", "price_label"] as const) assertString(value.card[key], `card.${key}`);
  for (const key of [
    "image_url",
    "image_fallback_url",
    "store_id",
    "brand",
    "brand_type",
    "category",
    "subcategory",
    "effective_unit",
    "promo_badge",
    "promo_badge_type",
    "promo_badge_source",
    "valid_from",
    "valid_to",
    "urgency_state",
    "urgency_badge_label",
    "expiry_source_type",
    "effective_valid_to",
  ] as const) {
    assertNullableString(value.card[key], `card.${key}`);
  }
  for (const key of [
    "price_current",
    "price_before",
    "price_loyalty",
    "price_sale",
    "effective_unit_price",
    "savings",
    "savings_percent",
    "promo_badge_confidence",
    "urgency_score_component",
    "expiry_confidence",
  ] as const) {
    assertNullableNumber(value.card[key], `card.${key}`);
  }
  if (!Array.isArray(value.card.promo_badge_reason_codes)) {
    throw new Error("OfferRouteDTO validation failed: card.promo_badge_reason_codes must be an array");
  }

  assertObject(value.data_source_status, "data_source_status");
  assertString(value.data_source_status.source_status, "data_source_status.source_status");
  assertNullableString(value.data_source_status.source_type, "data_source_status.source_type");
  assertNullableString(value.data_source_status.price_source, "data_source_status.price_source");
  assertNullableNumber(value.data_source_status.confidence, "data_source_status.confidence");
  assertNullableString(value.data_source_status.fallback_reason, "data_source_status.fallback_reason");
  if (typeof value.data_source_status.degraded !== "boolean") {
    throw new Error("OfferRouteDTO validation failed: data_source_status.degraded must be boolean");
  }
  if (!Array.isArray(value.data_source_status.metadata_keys)) {
    throw new Error("OfferRouteDTO validation failed: data_source_status.metadata_keys must be string[]");
  }
  if (JSON.stringify(value.source_status) !== JSON.stringify(value.data_source_status)) {
    throw new Error("OfferRouteDTO validation failed: source_status must match data_source_status");
  }
  assertObject(value.extensions, "extensions");
  return value as OfferRouteDTO;
}

export function compareOfferRouteDTOCore(left: OfferRouteDTO, right: OfferRouteDTO) {
  return {
    id: left.id === right.id,
    card: JSON.stringify(left.card) === JSON.stringify(right.card),
    data_source_status:
      JSON.stringify(left.data_source_status) === JSON.stringify(right.data_source_status),
    fallback_mode: left.fallback_mode === right.fallback_mode,
  };
}

export function buildCompareExtension(anchor: OfferRow, candidate: OfferRow) {
  const delta = calculateCrossStoreDelta(anchor, candidate, { claimCheaper: true });
  return {
    status: delta.status,
    degraded: !delta.valid,
    normalized_unit: delta.audit.normalizedUnit,
    price_delta: delta.perUnitDelta,
    relative_delta_percent: delta.relativeDeltaPercent,
    confidence: delta.confidence.score ?? null,
    reasons: delta.reasons,
  };
}

export function buildExportExtension(offer: OfferRow) {
  const normalized = normalizeOfferPrice(offer);
  return {
    normalized_price:
      normalized.selected != null ? normalized.selected.normalizedPrice : null,
    normalized_price_unit: normalized.selected?.normalizedUnit ?? null,
    normalized_price_confidence: normalized.confidence.score ?? null,
    normalization_audit:
      normalized.selected != null ? normalized.audit.version : normalized.ui.fallbackWording,
  };
}
