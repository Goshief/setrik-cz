import { isFeaturedPlacementOnSurface } from "@/lib/featuredPlacements";

export const SPONSORED_PRIORITY_MIN = 0;
export const SPONSORED_PRIORITY_MAX = 100;

export type SponsoredPlacementConfig = {
  enabled: boolean;
  priority: number;
  placement: string;
  startsAt: string;
  endsAt: string;
  storeId: string | null;
};

export type SponsoredPlacementRuntime = SponsoredPlacementConfig & {
  active: boolean;
  targetingBoost: number;
  targetingReasons: string[];
  inactiveReason:
    | "disabled"
    | "before_start"
    | "after_end"
    | "store_mismatch"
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

function parseInstant(value: unknown): Date | null {
  const raw = nonEmptyString(value);
  if (!raw) return null;
  const normalized = /^\d{4}-\d{2}-\d{2}$/.test(raw)
    ? `${raw}T00:00:00.000Z`
    : /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d{1,3})?)?$/.test(raw)
      ? `${raw}Z`
      : raw;
  const date = new Date(normalized);
  return Number.isNaN(date.getTime()) ? null : date;
}

export function readSponsoredPlacementConfig(
  payload: Record<string, unknown>,
): SponsoredPlacementConfig {
  const rawPriority = toNumber(payload.sponsored_priority) ?? toNumber(payload.priority);
  const priority = rawPriority == null
    ? 0
    : Math.trunc(Math.min(SPONSORED_PRIORITY_MAX, Math.max(SPONSORED_PRIORITY_MIN, rawPriority)));

  return {
    enabled: Boolean(payload.sponsored),
    priority,
    placement: nonEmptyString(payload.sponsored_placement) ?? "homepage",
    startsAt: nonEmptyString(payload.sponsored_starts_at) ?? "",
    endsAt: nonEmptyString(payload.sponsored_ends_at) ?? "",
    storeId: nonEmptyString(payload.sponsored_store_id),
  };
}

export function validateSponsoredPlacementPayload(
  payload: Record<string, unknown>,
): string[] {
  if (!payload.sponsored) return [];
  const errors: string[] = [];
  const config = readSponsoredPlacementConfig(payload);
  const startsAt = parseInstant(config.startsAt);
  const endsAt = parseInstant(config.endsAt);
  const rawPriority = toNumber(payload.sponsored_priority) ?? toNumber(payload.priority);

  if (!config.startsAt || !config.endsAt) {
    errors.push("Sponsored placement requires sponsored_starts_at and sponsored_ends_at.");
  }
  if (!startsAt) errors.push("sponsored_starts_at must be an ISO date/time.");
  if (!endsAt) errors.push("sponsored_ends_at must be an ISO date/time.");
  if (startsAt && endsAt && startsAt >= endsAt) {
    errors.push("sponsored_starts_at must be before sponsored_ends_at.");
  }
  if (
    rawPriority != null &&
    (rawPriority < SPONSORED_PRIORITY_MIN || rawPriority > SPONSORED_PRIORITY_MAX)
  ) {
    errors.push(
      `sponsored_priority must be between ${SPONSORED_PRIORITY_MIN} and ${SPONSORED_PRIORITY_MAX}.`,
    );
  }

  return errors;
}

export function evaluateSponsoredPlacement(
  payload: Record<string, unknown>,
  params: {
    now?: Date;
    storeId?: string | number | null;
    preferredStoreId?: string | number | null;
    clickedStoreIds?: string[];
    clickedCategories?: string[];
    offerCategory?: string | null;
  } = {},
): SponsoredPlacementRuntime {
  const config = readSponsoredPlacementConfig(payload);
  const now = params.now ?? new Date();
  const startsAt = parseInstant(config.startsAt);
  const endsAt = parseInstant(config.endsAt);
  const storeMatches =
    !config.storeId ||
    String(params.storeId ?? "").trim().toLowerCase() === config.storeId.toLowerCase();

  let inactiveReason: SponsoredPlacementRuntime["inactiveReason"] = null;
  if (!config.enabled) inactiveReason = "disabled";
  else if (!startsAt || !endsAt || startsAt >= endsAt) inactiveReason = "invalid_window";
  else if (!storeMatches) inactiveReason = "store_mismatch";
  else if (now < startsAt) inactiveReason = "before_start";
  else if (now >= endsAt) inactiveReason = "after_end";

  const normalizedStoreId = String(params.storeId ?? "").trim().toLowerCase();
  const preferredStoreId = String(params.preferredStoreId ?? "").trim().toLowerCase();
  const clickedStoreIds = new Set(
    (params.clickedStoreIds ?? []).map((value) => value.trim().toLowerCase()).filter(Boolean),
  );
  const clickedCategories = new Set(
    (params.clickedCategories ?? []).map((value) => value.trim().toLowerCase()).filter(Boolean),
  );
  const offerCategory = String(params.offerCategory ?? "").trim().toLowerCase();
  const targetingReasons: string[] = [];
  let targetingBoost = 0;
  if (normalizedStoreId && preferredStoreId && normalizedStoreId === preferredStoreId) {
    targetingBoost += 12;
    targetingReasons.push("sponsored_preferred_store");
  }
  if (normalizedStoreId && clickedStoreIds.has(normalizedStoreId)) {
    targetingBoost += 8;
    targetingReasons.push("sponsored_clicked_store");
  }
  if (offerCategory && clickedCategories.has(offerCategory)) {
    targetingBoost += 6;
    targetingReasons.push("sponsored_clicked_category");
  }

  return {
    ...config,
    active: inactiveReason === null,
    targetingBoost: Math.min(18, targetingBoost),
    targetingReasons,
    inactiveReason,
  };
}

export function isSponsoredPlacementOnHomepage(
  payload: Pick<SponsoredPlacementRuntime, "enabled" | "placement" | "active">,
): boolean {
  return isFeaturedPlacementOnSurface(
    {
      enabled: payload.enabled,
      placement: payload.placement,
      slotType: "homepage",
      active: payload.active,
    },
    "homepage",
  );
}
