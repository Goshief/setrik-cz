"use client";

import {
  getBrowserNavigator,
  isBrowser,
  postAnalyticsJson,
} from "@/lib/analytics/browserEnv";
import { allowsOptionalAnalytics, PRIVACY_CONSENT_EVENT } from "@/lib/privacyConsent";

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
let consentListenerRegistered = false;

function discardPendingEvents(): void {
  queue.length = 0;
  if (flushTimer) clearTimeout(flushTimer);
  flushTimer = null;
}

function ensureConsentListener(): void {
  if (consentListenerRegistered || !isBrowser()) return;
  window.addEventListener(PRIVACY_CONSENT_EVENT, discardPendingEvents);
  consentListenerRegistered = true;
}

function sendRuntimeEvents(events: RuntimeEventPayload[]): void {
  if (!isBrowser() || !allowsOptionalAnalytics() || events.length === 0) return;
  const body = JSON.stringify(events.length === 1 ? events[0] : events);
  if (getBrowserNavigator()?.webdriver !== true) {
    postAnalyticsJson("/api/runtime-events", body);
    return;
  }
  // Browser-test mode is subject to the same consent gate.
  void fetch("/api/runtime-events", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body,
    keepalive: true,
    credentials: "same-origin",
  });
}

function flushRuntimeEvents(): void {
  if (flushTimer) clearTimeout(flushTimer);
  flushTimer = null;
  if (!allowsOptionalAnalytics()) {
    discardPendingEvents();
    return;
  }
  const events = queue.splice(0, MAX_BATCH_SIZE);
  sendRuntimeEvents(events);
  if (queue.length > 0) flushTimer = setTimeout(flushRuntimeEvents, FLUSH_DELAY_MS);
}

export function recordRuntimeEvent(payload: RuntimeEventPayload): void {
  try {
    if (!isBrowser() || !allowsOptionalAnalytics()) return;
    ensureConsentListener();
    if (process.env.NODE_ENV === "development" && payload.eventType === "badge_rendered") return;
    queue.push(payload);
    if (queue.length >= MAX_BATCH_SIZE) {
      flushRuntimeEvents();
      return;
    }
    flushTimer ??= setTimeout(flushRuntimeEvents, FLUSH_DELAY_MS);
  } catch {
    /* optional analytics never block UI */
  }
}
