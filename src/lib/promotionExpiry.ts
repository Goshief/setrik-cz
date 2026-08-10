import type { OfferRow } from "@/lib/offerDisplay";
import {
  OFFER_URGENCY_BADGE_LABEL_ENDS_SOON,
  OFFER_URGENCY_BADGE_LABEL_ENDS_TODAY,
  OFFER_URGENCY_BADGE_LABEL_ENDS_TOMORROW,
} from "@/lib/offerUrgencyBadgeLabelCopy";

export const PRODUCT_TIMEZONE = "Europe/Prague";
export const URGENCY_SCORING_VERSION = "bod44-expiry-urgency-v1";
export const URGENCY_BOOSTS = {
  expires_today: 34,
  expires_tomorrow: 20,
  expires_soon: 8,
  expired: 0,
  unknown: 0,
} as const;
export const URGENCY_MAX_BOOST = 34;

export type UrgencyState =
  | "expired"
  | "expires_today"
  | "expires_tomorrow"
  | "expires_soon"
  | "unknown";

export type ExpirySourceType =
  | "admin_override"
  | "item_explicit"
  | "flyer_inherited"
  | "inferred"
  | "unknown"
  | "suspect";

export type ExpiryResolution = {
  effectiveValidTo: string | null;
  sourceType: ExpirySourceType;
  confidence: number;
  state: UrgencyState;
  daysUntilExpiry: number | null;
  scoreComponent: number;
  badgeLabel: string | null;
  highlight: boolean;
  disabled: boolean;
  rankExplanation: string | null;
  timezone: string;
  computedForYmd: string;
  scoringVersion: string;
};

const localYmdFormatters = new Map<string, Intl.DateTimeFormat>();
const expiryResolutionCache = new WeakMap<OfferRow, Map<string, ExpiryResolution>>();

function text(value: unknown): string {
  return String(value ?? "").trim();
}

function boolValue(value: unknown): boolean {
  if (value === true) return true;
  if (typeof value === "string") return ["true", "t", "1", "yes"].includes(value.toLowerCase());
  return false;
}

function numberValue(value: unknown, fallback: number): number {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string" && value.trim()) {
    const parsed = Number(value.trim().replace(",", "."));
    if (Number.isFinite(parsed)) return parsed;
  }
  return fallback;
}

function isValidYmd(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

export function localYmd(date: Date, timezone = PRODUCT_TIMEZONE): string {
  try {
    const formatter =
      localYmdFormatters.get(timezone) ??
      new Intl.DateTimeFormat("en-CA", {
        timeZone: timezone,
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
      });
    localYmdFormatters.set(timezone, formatter);
    const parts = formatter.formatToParts(date);
    const y = parts.find((part) => part.type === "year")?.value;
    const m = parts.find((part) => part.type === "month")?.value;
    const d = parts.find((part) => part.type === "day")?.value;
    if (y && m && d) return `${y}-${m}-${d}`;
  } catch {
    // Fall through to UTC if runtime lacks timezone support.
  }
  return date.toISOString().slice(0, 10);
}

function dateOnly(value: unknown): string | null {
  const raw = text(value);
  if (!raw) return null;
  const ymd = raw.slice(0, 10);
  return isValidYmd(ymd) ? ymd : null;
}

function daysBetweenYmd(targetYmd: string, todayYmd: string): number | null {
  if (!isValidYmd(targetYmd) || !isValidYmd(todayYmd)) return null;
  const target = Date.UTC(
    Number(targetYmd.slice(0, 4)),
    Number(targetYmd.slice(5, 7)) - 1,
    Number(targetYmd.slice(8, 10)),
  );
  const today = Date.UTC(
    Number(todayYmd.slice(0, 4)),
    Number(todayYmd.slice(5, 7)) - 1,
    Number(todayYmd.slice(8, 10)),
  );
  return Math.round((target - today) / 86400000);
}

function normalizeSource(value: unknown, hasValidTo: boolean): ExpirySourceType {
  const source = text(value).toLowerCase();
  if (source === "admin_override") return "admin_override";
  if (source === "item_explicit") return "item_explicit";
  if (source === "flyer_inherited") return "flyer_inherited";
  if (source === "inferred") return "inferred";
  if (source === "suspect") return "suspect";
  return hasValidTo ? "item_explicit" : "unknown";
}

function stateFromDays(daysUntilExpiry: number | null): UrgencyState {
  if (daysUntilExpiry == null) return "unknown";
  if (daysUntilExpiry < 0) return "expired";
  if (daysUntilExpiry === 0) return "expires_today";
  if (daysUntilExpiry === 1) return "expires_tomorrow";
  if (daysUntilExpiry <= 3) return "expires_soon";
  return "unknown";
}

export function resolvePromotionExpiry(
  offer: OfferRow,
  options: { now?: Date; todayYmd?: string; timezone?: string } = {},
): ExpiryResolution {
  const timezone = options.timezone ?? PRODUCT_TIMEZONE;
  const computedForYmd = options.todayYmd ?? localYmd(options.now ?? new Date(), timezone);
  const cacheKey = `${timezone}:${computedForYmd}`;
  const cached = expiryResolutionCache.get(offer)?.get(cacheKey);
  if (cached) return cached;
  const disabled = boolValue(offer.urgency_disabled);
  const rawValidTo = dateOnly(offer.valid_to);
  const effectiveValidTo = rawValidTo;
  const sourceType = normalizeSource(offer.expiry_source_type, rawValidTo != null);
  const confidence = effectiveValidTo ? 1 : 0;

  const usable =
    Boolean(effectiveValidTo) &&
    !disabled &&
    sourceType !== "suspect" &&
    confidence >= 0.75;
  const daysUntilExpiry = usable && effectiveValidTo
    ? daysBetweenYmd(effectiveValidTo, computedForYmd)
    : null;
  const state = disabled ? "unknown" : stateFromDays(daysUntilExpiry);
  const uncappedBoost = disabled ? 0 : URGENCY_BOOSTS[state];
  const scoreComponent = Math.min(URGENCY_MAX_BOOST, uncappedBoost);
  const badgeLabel =
    disabled
      ? null
      : state === "expires_today"
        ? OFFER_URGENCY_BADGE_LABEL_ENDS_TODAY
        : state === "expires_tomorrow"
          ? OFFER_URGENCY_BADGE_LABEL_ENDS_TOMORROW
          : state === "expires_soon"
            ? OFFER_URGENCY_BADGE_LABEL_ENDS_SOON
            : null;
  const rankExplanation =
    scoreComponent > 0
      ? `urgency_${state}+${scoreComponent} (${sourceType}, ${effectiveValidTo})`
      : null;

  const resolution: ExpiryResolution = {
    effectiveValidTo,
    sourceType,
    confidence,
    state,
    daysUntilExpiry,
    scoreComponent,
    badgeLabel,
    highlight: state === "expires_today" || state === "expires_tomorrow",
    disabled,
    rankExplanation,
    timezone,
    computedForYmd,
    scoringVersion: URGENCY_SCORING_VERSION,
  };
  const offerCache = expiryResolutionCache.get(offer) ?? new Map<string, ExpiryResolution>();
  offerCache.set(cacheKey, resolution);
  expiryResolutionCache.set(offer, offerCache);
  return resolution;
}

export function isOfferExpiredByPromotionExpiry(
  offer: OfferRow,
  options: { now?: Date; todayYmd?: string; timezone?: string } = {},
): boolean {
  return resolvePromotionExpiry(offer, options).state === "expired";
}
