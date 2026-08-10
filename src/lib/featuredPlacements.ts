export const FEATURED_PRIORITY_MIN = 0;
export const FEATURED_PRIORITY_MAX = 100;

export const FEATURED_SLOT_TYPES = [
  "homepage",
  "prehled",
  "global",
  "section",
] as const;

export type FeaturedSlotType = (typeof FEATURED_SLOT_TYPES)[number];
export type FeaturedSurface = "homepage" | "prehled" | "section";

const FEATURED_ACCENT_PALETTE = new Set([
  "#fde68a",
  "#f59e0b",
  "#fcd34d",
  "#bfdbfe",
  "#bbf7d0",
  "#fecaca",
  "#ddd6fe",
]);

export type FeaturedPlacementConfig = {
  enabled: boolean;
  priority: number;
  slotType: FeaturedSlotType;
  placement: string;
  startsAt: string;
  endsAt: string;
  highlightColor: string | null;
  storeId: string | null;
  category: string | null;
  subcategory: string | null;
  segment: string | null;
  windowLabel: string | null;
};

export type FeaturedPlacementRuntime = FeaturedPlacementConfig & {
  active: boolean;
  inactiveReason:
    | "disabled"
    | "before_start"
    | "after_end"
    | "store_mismatch"
    | "category_mismatch"
    | "subcategory_mismatch"
    | "segment_mismatch"
    | "invalid_window"
    | null;
};

function nonEmptyString(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed ? trimmed : null;
}

function toNumber(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string" && value.trim()) {
    const parsed = Number(value.trim().replace(",", "."));
    return Number.isFinite(parsed) ? parsed : null;
  }
  return null;
}

export function parseFeaturedInstant(value: unknown): Date | null {
  const raw = nonEmptyString(value);
  if (!raw) return null;
  // Deterministic UTC parsing: avoid locale-dependent runtime drift between SSR/DB/users.
  const normalized = /^\d{4}-\d{2}-\d{2}$/.test(raw)
    ? `${raw}T00:00:00.000Z`
    : /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d{1,3})?)?$/.test(raw)
      ? `${raw}Z`
      : raw;
  const date = new Date(normalized);
  return Number.isNaN(date.getTime()) ? null : date;
}

function parsePlacementTokens(value: unknown): Set<string> {
  const raw = nonEmptyString(value);
  if (!raw) return new Set();
  return new Set(
    raw
      .toLowerCase()
      .split(/[,\s;|]+/)
      .map((token) => token.trim())
      .filter(Boolean),
  );
}

function isAllowedPlacementToken(token: string): boolean {
  return (
    token === "global" ||
    token === "homepage" ||
    token === "home" ||
    token === "prehled" ||
    token === "section" ||
    /^section[:/]/.test(token)
  );
}

function normalizeSurfaceToken(token: string): FeaturedSurface | "global" | null {
  if (token === "global") return "global";
  if (token === "homepage" || token === "home") return "homepage";
  if (token === "prehled") return "prehled";
  if (token === "section" || /^section[:/]/.test(token)) return "section";
  return null;
}

function normalizeComparableString(value: unknown): string | null {
  const raw = nonEmptyString(value);
  return raw ? raw.toLowerCase() : null;
}

function normalizePriority(payload: Record<string, unknown>): number {
  const raw =
    toNumber(payload.featured_priority) ??
    toNumber(payload.priority) ??
    toNumber(payload.manual_rank);
  if (raw == null) return 0;
  return Math.trunc(Math.min(FEATURED_PRIORITY_MAX, Math.max(FEATURED_PRIORITY_MIN, raw)));
}

function normalizeSlotType(value: unknown): FeaturedSlotType {
  const raw = nonEmptyString(value);
  return FEATURED_SLOT_TYPES.includes(raw as FeaturedSlotType)
    ? (raw as FeaturedSlotType)
    : "global";
}

export function normalizeFeaturedAccent(value: unknown): string | null {
  const raw = nonEmptyString(value)?.toLowerCase() ?? null;
  if (!raw) return null;
  return FEATURED_ACCENT_PALETTE.has(raw) ? raw : null;
}

export function readFeaturedPlacementConfig(payload: Record<string, unknown>): FeaturedPlacementConfig {
  const startsAt =
    nonEmptyString(payload.featured_starts_at) ??
    nonEmptyString(payload.campaign_starts_at) ??
    "";
  const endsAt =
    nonEmptyString(payload.featured_ends_at) ??
    nonEmptyString(payload.campaign_ends_at) ??
    "";
  const slotType = normalizeSlotType(payload.featured_slot_type ?? payload.slot_type);

  return {
    enabled: Boolean(payload.featured),
    priority: normalizePriority(payload),
    slotType,
    placement:
      nonEmptyString(payload.featured_placement) ??
      (slotType === "global" ? "homepage,prehled" : slotType),
    startsAt,
    endsAt,
    highlightColor: normalizeFeaturedAccent(payload.highlight_color),
    storeId: nonEmptyString(payload.featured_store_id),
    category:
      nonEmptyString(payload.featured_target_category) ??
      nonEmptyString(payload.featured_category),
    subcategory:
      nonEmptyString(payload.featured_target_subcategory) ??
      nonEmptyString(payload.featured_subcategory),
    segment:
      nonEmptyString(payload.featured_target_segment) ??
      nonEmptyString(payload.featured_segment),
    windowLabel: nonEmptyString(payload.featured_window_label),
  };
}

export function validateFeaturedPlacementPayload(payload: Record<string, unknown>): string[] {
  if (!payload.featured) return [];
  const errors: string[] = [];
  const config = readFeaturedPlacementConfig(payload);
  const rawSlotType = nonEmptyString(payload.featured_slot_type ?? payload.slot_type);
  const placementTokens = parsePlacementTokens(payload.featured_placement);
  const rawPriority =
    toNumber(payload.featured_priority) ??
    toNumber(payload.priority) ??
    toNumber(payload.manual_rank);
  const startsAt = parseFeaturedInstant(config.startsAt);
  const endsAt = parseFeaturedInstant(config.endsAt);

  if (!config.startsAt || !config.endsAt) {
    errors.push("Featured campaign requires featured_starts_at and featured_ends_at.");
  }
  if (!startsAt) errors.push("featured_starts_at must be an ISO date/time.");
  if (!endsAt) errors.push("featured_ends_at must be an ISO date/time.");
  if (startsAt && endsAt && startsAt >= endsAt) {
    errors.push("featured_starts_at must be before featured_ends_at.");
  }
  if (
    rawPriority != null &&
    (rawPriority < FEATURED_PRIORITY_MIN || rawPriority > FEATURED_PRIORITY_MAX)
  ) {
    errors.push(`featured_priority must be between ${FEATURED_PRIORITY_MIN} and ${FEATURED_PRIORITY_MAX}.`);
  }
  if (rawSlotType && !FEATURED_SLOT_TYPES.includes(rawSlotType as FeaturedSlotType)) {
    errors.push("featured_slot_type is not allowed.");
  }
  if ([...placementTokens].some((token) => !isAllowedPlacementToken(token))) {
    errors.push("featured_placement contains unsupported surface tokens.");
  }
  if (
    config.slotType !== "global" &&
    placementTokens.size > 0 &&
    ![...placementTokens]
      .map(normalizeSurfaceToken)
      .includes(config.slotType)
  ) {
    errors.push("featured_placement must include the selected featured_slot_type.");
  }
  if (payload.highlight_color && !config.highlightColor) {
    errors.push("highlight_color must use an approved accessible featured accent.");
  }

  return errors;
}

export function evaluateFeaturedPlacement(
  payload: Record<string, unknown>,
  params: {
    now?: Date;
    storeId?: string | number | null;
    category?: string | null;
    subcategory?: string | null;
    segment?: string | null;
  } = {},
): FeaturedPlacementRuntime {
  const config = readFeaturedPlacementConfig(payload);
  const now = params.now ?? new Date();
  const startsAt = parseFeaturedInstant(config.startsAt);
  const endsAt = parseFeaturedInstant(config.endsAt);
  const storeMatches =
    !config.storeId ||
    String(params.storeId ?? "").trim().toLowerCase() === config.storeId.toLowerCase();
  const categoryMatches =
    !config.category ||
    normalizeComparableString(params.category) === normalizeComparableString(config.category);
  const subcategoryMatches =
    !config.subcategory ||
    normalizeComparableString(params.subcategory) === normalizeComparableString(config.subcategory);
  const segmentMatches =
    !config.segment ||
    normalizeComparableString(params.segment) === normalizeComparableString(config.segment);

  let inactiveReason: FeaturedPlacementRuntime["inactiveReason"] = null;
  if (!config.enabled) inactiveReason = "disabled";
  else if (!startsAt || !endsAt || startsAt >= endsAt) inactiveReason = "invalid_window";
  else if (!storeMatches) inactiveReason = "store_mismatch";
  else if (!categoryMatches) inactiveReason = "category_mismatch";
  else if (!subcategoryMatches) inactiveReason = "subcategory_mismatch";
  else if (!segmentMatches) inactiveReason = "segment_mismatch";
  else if (now < startsAt) inactiveReason = "before_start";
  else if (now >= endsAt) inactiveReason = "after_end";

  return {
    ...config,
    active: inactiveReason === null,
    inactiveReason,
  };
}

export function isFeaturedPlacementOnSurface(
  payload: {
    enabled: boolean;
    slotType?: unknown;
    placement?: unknown;
    active?: boolean;
  },
  surface: FeaturedSurface,
): boolean {
  if (!payload.enabled) return false;
  if (payload.active === false) return false;

  const slotType = normalizeSlotType(payload.slotType);
  const tokens = parsePlacementTokens(payload.placement);
  if (tokens.has("global")) return true;

  if (tokens.size === 0) {
    return slotType === "global" || slotType === surface;
  }

  const normalized = [...tokens]
    .map(normalizeSurfaceToken)
    .filter((token): token is FeaturedSurface | "global" => token != null);

  return normalized.includes("global") || normalized.includes(surface);
}
