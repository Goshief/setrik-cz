"use client";

import {
  dispatchAnalyticsCustomEvent,
  isBrowser,
  postAnalyticsJson,
} from "@/lib/analytics/browserEnv";
import type { EventName, TrackEventPayload } from "@/lib/analytics/events";
import { isEventName, normalizeEventName } from "@/lib/analytics/events";
import type { RuntimeEventPayload } from "@/lib/runtimeEventClient";
import { recordRuntimeEvent } from "@/lib/runtimeEventClient";

export type { TrackEventPayload } from "@/lib/analytics/events";

function text(value: unknown): string | null {
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

function num(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

function jsonSafePayload(payload: TrackEventPayload | undefined): TrackEventPayload {
  if (!payload || typeof payload !== "object") {
    return {};
  }
  try {
    JSON.stringify(payload);
    return payload;
  } catch {
    return {};
  }
}

function mapCanonicalToRuntimeEventType(name: EventName): RuntimeEventPayload["eventType"] {
  switch (name) {
    case "add_to_list":
      return "add_to_cart";
    case "offer_card_click":
    case "sponsored_offer_click":
      return "offer_clicked";
    case "favorite_offer":
      return "watchlist_add";
    default:
      return "cta_click";
  }
}

const RUNTIME_OFFER_EVENTS = new Set<EventName>([
  "add_to_list",
  "offer_card_click",
  "sponsored_offer_click",
  "sponsored_offer_view",
  "favorite_offer",
  "grain_earned",
]);

const CATALOG_SERVER_EVENTS = new Set<EventName>([
  "homepage_view",
  "search_submit",
  "partner_cta_click",
  "cta_click",
  "premium_cta_click",
  "category_page_view",
  "store_page_view",
  "favorite_store",
]);

function postCatalogEvent(name: EventName, payload: TrackEventPayload): void {
  if (!isBrowser()) {
    return;
  }
  try {
    const body = JSON.stringify({
      catalogEvent: name,
      catalogPayload: payload,
    });
    postAnalyticsJson("/api/runtime-events", body);
  } catch {
    /* ignore */
  }
}

/**
 * Fire-and-forget legacy bridge: accepts raw names, maps to catalog, then tracks.
 */
export function trackLegacyEvent(rawName: string, payload: TrackEventPayload = {}): void {
  try {
    const name = normalizeEventName(rawName, payload);
    if (!name) {
      return;
    }
    trackEvent(name, payload);
  } catch {
    /* ignore */
  }
}

export function trackEvent(name: EventName, payload: TrackEventPayload = {}): void {
  try {
    if (!isBrowser()) {
      return;
    }
    if (!isEventName(name)) {
      return;
    }

    const safe = jsonSafePayload(payload);
    dispatchAnalyticsCustomEvent(name, safe);

    const offerId = text(safe.offerId);

    if (offerId && RUNTIME_OFFER_EVENTS.has(name)) {
      recordRuntimeEvent({
        offerId,
        eventType: mapCanonicalToRuntimeEventType(name),
        category: text(safe.category),
        subcategory: text(safe.subcategory),
        brand: text(safe.brand),
        storeId: text(safe.storeId),
        name: text(safe.offerName) ?? text(safe.name),
        source: text(safe.placement) ?? text(safe.source) ?? "track_event",
        badgeType: text(safe.badgeType),
        badgeSource: text(safe.badgeSource),
        confidence: num(safe.confidence),
        reasonCodes: Array.isArray(safe.reasonCodes)
          ? safe.reasonCodes.filter((item): item is string => typeof item === "string")
          : [],
        position: num(safe.position),
        sponsored: name === "sponsored_offer_click" || name === "sponsored_offer_view",
      });
    }

    const shouldCatalog =
      CATALOG_SERVER_EVENTS.has(name) ||
      (name === "grain_earned" && !offerId) ||
      (name === "favorite_offer" && !offerId);
    if (shouldCatalog) {
      postCatalogEvent(name, safe);
    }
  } catch {
    /* tracking must never block the UI */
  }
}
