/**
 * Canonical first-party web analytics taxonomy for setrik.cz.
 * Legacy catalog names remain accepted as aliases.
 */

export const CANONICAL_EVENT_NAMES = [
  "page_view",
  "search_performed",
  "search_result_clicked",
  "search_zero_results",
  "filter_applied",
  "filter_removed",
  "sort_changed",
  "store_selected",
  "category_selected",
  "location_changed",
  "offer_impression",
  "offer_viewed",
  "offer_clicked",
  "add_to_list",
  "remove_from_list",
  "favorite_offer",
  "favorite_store",
  "grain_earned",
  "shopping_list_created",
  "shopping_list_cleared",
  "shopping_plan_created",
  "shopping_plan_updated",
  "registration_started",
  "registration_completed",
  "login_completed",
  "pagination_clicked",
  "navigation_clicked",
  "external_link_clicked",
  "error_seen",
  "session_started",
] as const;

export type CanonicalEventName = (typeof CANONICAL_EVENT_NAMES)[number];

export const LEGACY_EVENT_NAMES = [
  "homepage_view",
  "search_submit",
  "offer_card_click",
  "favorite_offer",
  "favorite_store",
  "grain_earned",
  "sponsored_offer_view",
  "sponsored_offer_click",
  "seasonal_hub_click",
  "partner_cta_click",
  "cta_click",
  "category_page_view",
  "store_page_view",
  "premium_cta_click",
] as const;

export type LegacyEventName = (typeof LEGACY_EVENT_NAMES)[number];

export const RUNTIME_EVENT_TYPES = [
  "click",
  "cta_click",
  "add_to_cart",
  "watchlist_add",
  "badge_generated",
  "badge_rendered",
  "offer_clicked",
] as const;

export type RuntimeEventType = (typeof RUNTIME_EVENT_TYPES)[number];

const CANONICAL_SET = new Set<string>(CANONICAL_EVENT_NAMES);
const LEGACY_SET = new Set<string>(LEGACY_EVENT_NAMES);
const RUNTIME_TYPE_SET = new Set<string>(RUNTIME_EVENT_TYPES);

const ALIAS_TO_CANONICAL: Record<string, CanonicalEventName> = {
  homepage_view: "page_view",
  search_submit: "search_performed",
  offer_card_click: "offer_clicked",
  sponsored_offer_click: "offer_clicked",
  sponsored_offer_view: "offer_impression",
  add_to_cart: "add_to_list",
  click: "offer_clicked",
  offer_clicked: "offer_clicked",
  watchlist_add: "favorite_offer",
  category_page_view: "page_view",
  store_page_view: "page_view",
  generic_cta_click: "navigation_clicked",
  cta_click: "navigation_clicked",
  partner_cta_click: "navigation_clicked",
  premium_cta_click: "navigation_clicked",
  seasonal_hub_click: "navigation_clicked",
};

export const ANALYTICS_SCHEMA_VERSION = 1;
export const ANALYTICS_SESSION_TIMEOUT_MS = 30 * 60 * 1000;

export function isCanonicalEventName(value: unknown): value is CanonicalEventName {
  return typeof value === "string" && CANONICAL_SET.has(value);
}

export function isLegacyEventName(value: unknown): value is LegacyEventName {
  return typeof value === "string" && LEGACY_SET.has(value);
}

export function isRuntimeEventType(value: unknown): value is RuntimeEventType {
  return typeof value === "string" && RUNTIME_TYPE_SET.has(value);
}

export function isAllowedIngestEventName(value: unknown): boolean {
  return (
    isCanonicalEventName(value) ||
    isLegacyEventName(value) ||
    isRuntimeEventType(value) ||
    (typeof value === "string" && value in ALIAS_TO_CANONICAL)
  );
}

export function toCanonicalEventName(rawName: string): CanonicalEventName | null {
  const trimmed = rawName.trim();
  if (!trimmed) return null;
  if (isCanonicalEventName(trimmed)) return trimmed;
  const aliased = ALIAS_TO_CANONICAL[trimmed];
  if (aliased) return aliased;
  return null;
}

export function normalizeSearchQuery(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const normalized = raw.replace(/\s+/g, " ").trim().toLocaleLowerCase("cs-CZ");
  if (!normalized) return null;
  return normalized.slice(0, 200);
}
