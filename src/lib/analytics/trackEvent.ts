"use client";

import {
  dispatchAnalyticsCustomEvent,
  isBrowser,
} from "@/lib/analytics/browserEnv";
import type { EventName, TrackEventPayload } from "@/lib/analytics/events";
import { isEventName, normalizeEventName } from "@/lib/analytics/events";
import { trackAnalyticsEvent } from "@/lib/analytics/client";

export type { TrackEventPayload } from "@/lib/analytics/events";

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
    trackAnalyticsEvent(name, safe);
  } catch {
    /* tracking must never block the UI */
  }
}
