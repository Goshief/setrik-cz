"use client";

import { isBrowser } from "@/lib/analytics/browserEnv";
import { trackAnalyticsEvent } from "@/lib/analytics/client";

export type RuntimeEventPayload = {
  offerId: string;
  category?: string | null;
  subcategory?: string | null;
  brand?: string | null;
  storeId?: string | null;
  name?: string | null;
  source?: string | null;
  badgeType?: string | null;
  badgeSource?: string | null;
  confidence?: number | null;
  reasonCodes?: string[] | null;
  position?: number | null;
  sponsored?: boolean | null;
  eventType:
    | "click"
    | "cta_click"
    | "add_to_cart"
    | "watchlist_add"
    | "badge_generated"
    | "badge_rendered"
    | "offer_clicked";
};

const FLUSH_DELAY_MS = 1200;
const MAX_BATCH_SIZE = 20;
const queue: RuntimeEventPayload[] = [];
let flushTimer: ReturnType<typeof setTimeout> | null = null;

function sendRuntimeEvents(events: RuntimeEventPayload[]): void {
  if (!isBrowser() || events.length === 0) {
    return;
  }

  for (const event of events) {
    trackAnalyticsEvent(event.eventType, {
      offerId: event.offerId,
      category: event.category,
      subcategory: event.subcategory,
      brand: event.brand,
      storeId: event.storeId,
      name: event.name,
      source: event.source,
      badgeType: event.badgeType,
      badgeSource: event.badgeSource,
      confidence: event.confidence,
      reasonCodes: event.reasonCodes,
      position: event.position,
      sponsored: event.sponsored,
    });
  }
}

function flushRuntimeEvents(): void {
  if (flushTimer) {
    clearTimeout(flushTimer);
    flushTimer = null;
  }
  const events = queue.splice(0, MAX_BATCH_SIZE);
  sendRuntimeEvents(events);
  if (queue.length > 0) {
    flushTimer = setTimeout(flushRuntimeEvents, FLUSH_DELAY_MS);
  }
}

export function recordRuntimeEvent(payload: RuntimeEventPayload): void {
  try {
    if (!isBrowser()) {
      return;
    }

    if (
      process.env.NODE_ENV === "development" &&
      payload.eventType === "badge_rendered"
    ) {
      return;
    }

    queue.push(payload);
    if (queue.length >= MAX_BATCH_SIZE) {
      flushRuntimeEvents();
      return;
    }
    flushTimer ??= setTimeout(flushRuntimeEvents, FLUSH_DELAY_MS);
  } catch {
    /* analytics must never block UI */
  }
}
