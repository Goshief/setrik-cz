"use client";

import {
  getBrowserNavigator,
  isBrowser,
  postAnalyticsJson,
} from "@/lib/analytics/browserEnv";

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

  const body = JSON.stringify(events.length === 1 ? events[0] : events);
  const shouldPreferFetch = getBrowserNavigator()?.webdriver === true;

  if (!shouldPreferFetch) {
    postAnalyticsJson("/api/runtime-events", body);
    return;
  }

  void fetch("/api/runtime-events", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body,
    keepalive: true,
    credentials: "same-origin",
  });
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
