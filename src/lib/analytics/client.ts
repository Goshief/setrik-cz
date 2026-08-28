"use client";

import {
  getBrowserNavigator,
  getBrowserWindow,
  isBrowser,
  postAnalyticsJson,
} from "@/lib/analytics/browserEnv";
import {
  ANALYTICS_SCHEMA_VERSION,
  ANALYTICS_SESSION_TIMEOUT_MS,
  toCanonicalEventName,
  type CanonicalEventName,
} from "@/lib/analytics/taxonomy";
import { clipId, clipText, sanitizeProperties } from "@/lib/analytics/sanitize";
import { normalizeSearchQuery } from "@/lib/analytics/taxonomy";

const AID_KEY = "setrik_analytics_aid";
const SESSION_KEY = "setrik_analytics_session";
const RETURNING_KEY = "setrik_analytics_seen";
const FLUSH_DELAY_MS = 1100;
const MAX_BATCH = 20;

export type TrackEventPayload = Record<string, unknown>;

type SessionState = {
  sessionId: string;
  anonymousId: string;
  startedAt: string;
  lastActivityAt: string;
  landingPathname: string;
  initialReferrer: string;
  isReturning: boolean;
  utmSource: string | null;
  utmMedium: string | null;
  utmCampaign: string | null;
  utmTerm: string | null;
  utmContent: string | null;
};

type QueuedEvent = {
  event_name: CanonicalEventName;
  occurred_at: string;
  anonymous_id: string;
  session_id: string;
  pathname: string | null;
  referrer: string | null;
  utm_source: string | null;
  utm_medium: string | null;
  utm_campaign: string | null;
  utm_term: string | null;
  utm_content: string | null;
  entity_type: string | null;
  entity_id: string | null;
  offer_id: string | null;
  store_id: string | null;
  category: string | null;
  search_query: string | null;
  properties: Record<string, unknown>;
  schema_version: number;
};

const queue: QueuedEvent[] = [];
let flushTimer: ReturnType<typeof setTimeout> | null = null;
let memorySession: SessionState | null = null;

function analyticsAllowed(): boolean {
  const navigatorRef = getBrowserNavigator();
  if (navigatorRef?.doNotTrack === "1") return false;
  return (navigatorRef as Navigator & { globalPrivacyControl?: boolean } | null)
    ?.globalPrivacyControl !== true;
}

function randomId(): string {
  const cryptoRef = getBrowserWindow()?.crypto;
  if (cryptoRef && typeof cryptoRef.randomUUID === "function") {
    return cryptoRef.randomUUID();
  }
  return `a${Math.random().toString(16).slice(2)}${Date.now().toString(16)}`;
}

function readStorage(key: string): string | null {
  try {
    return getBrowserWindow()?.localStorage.getItem(key) ?? null;
  } catch {
    return null;
  }
}

function writeStorage(key: string, value: string): void {
  try {
    getBrowserWindow()?.localStorage.setItem(key, value);
  } catch {
    /* quota / private mode */
  }
}

function utmFromSearch(search: string): Pick<
  SessionState,
  "utmSource" | "utmMedium" | "utmCampaign" | "utmTerm" | "utmContent"
> {
  const params = new URLSearchParams(search.startsWith("?") ? search.slice(1) : search);
  const read = (name: string) => clipText(params.get(name), 80);
  return {
    utmSource: read("utm_source"),
    utmMedium: read("utm_medium"),
    utmCampaign: read("utm_campaign"),
    utmTerm: read("utm_term"),
    utmContent: read("utm_content"),
  };
}

function readAnonymousId(): string {
  const existing = readStorage(AID_KEY);
  if (existing && existing.length >= 8) return existing.slice(0, 64);
  const created = randomId();
  writeStorage(AID_KEY, created);
  return created;
}

function parseSession(raw: string | null): SessionState | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as SessionState;
    if (!parsed?.sessionId || !parsed.anonymousId) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function getAnalyticsSession(now = Date.now()): SessionState | null {
  if (!isBrowser()) return null;
  if (memorySession) {
    const idle = now - Date.parse(memorySession.lastActivityAt);
    if (Number.isFinite(idle) && idle < ANALYTICS_SESSION_TIMEOUT_MS) {
      return memorySession;
    }
  }
  const stored = parseSession(readStorage(SESSION_KEY));
  if (stored) {
    const idle = now - Date.parse(stored.lastActivityAt);
    if (Number.isFinite(idle) && idle < ANALYTICS_SESSION_TIMEOUT_MS) {
      memorySession = stored;
      return stored;
    }
  }
  return null;
}

export function ensureAnalyticsSession(): { session: SessionState; started: boolean } {
  const now = Date.now();
  const existing = getAnalyticsSession(now);
  if (existing) {
    existing.lastActivityAt = new Date(now).toISOString();
    memorySession = existing;
    writeStorage(SESSION_KEY, JSON.stringify(existing));
    return { session: existing, started: false };
  }

  const win = getBrowserWindow();
  const utm = utmFromSearch(win?.location.search ?? "");
  const seen = readStorage(RETURNING_KEY) === "1";
  const session: SessionState = {
    sessionId: randomId(),
    anonymousId: readAnonymousId(),
    startedAt: new Date(now).toISOString(),
    lastActivityAt: new Date(now).toISOString(),
    landingPathname: clipText(win?.location.pathname, 300) ?? "/",
    initialReferrer: clipText(win?.document?.referrer, 400) ?? "",
    isReturning: seen,
    ...utm,
  };
  writeStorage(RETURNING_KEY, "1");
  writeStorage(SESSION_KEY, JSON.stringify(session));
  memorySession = session;
  return { session, started: true };
}

function send(body: string): void {
  const preferFetch = getBrowserNavigator()?.webdriver === true;
  if (preferFetch) {
    void fetch("/api/runtime-events", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body,
      keepalive: true,
      credentials: "same-origin",
    }).catch(() => undefined);
    return;
  }
  postAnalyticsJson("/api/runtime-events", body);
}

function flush(): void {
  if (flushTimer) {
    clearTimeout(flushTimer);
    flushTimer = null;
  }
  if (queue.length === 0) return;
  const events = queue.splice(0, MAX_BATCH);
  const session = memorySession ?? getAnalyticsSession();
  try {
    send(
      JSON.stringify({
        schema_version: ANALYTICS_SCHEMA_VERSION,
        session: session
          ? {
              started_at: session.startedAt,
              landing_pathname: session.landingPathname,
              initial_referrer: session.initialReferrer,
              is_returning: session.isReturning,
              utm_source: session.utmSource,
              utm_medium: session.utmMedium,
              utm_campaign: session.utmCampaign,
              utm_term: session.utmTerm,
              utm_content: session.utmContent,
            }
          : null,
        events,
      }),
    );
  } catch {
    /* never throw to callers */
  }
  if (queue.length > 0) {
    flushTimer = setTimeout(flush, FLUSH_DELAY_MS);
  }
}

function enqueue(eventName: CanonicalEventName, payload: TrackEventPayload, extras?: {
  pathname?: string | null;
}): void {
  if (!isBrowser() || !analyticsAllowed()) return;
  const { session, started } = ensureAnalyticsSession();
  if (started && eventName !== "session_started") {
    enqueue("session_started", { landing: session.landingPathname });
  }
  const win = getBrowserWindow();
  const properties = sanitizeProperties(payload);
  const pathname =
    clipText(extras?.pathname ?? payload.pathname ?? payload.path ?? win?.location.pathname, 300);
  const searchQuery = clipText(
    payload.search_query ?? payload.searchQuery ?? payload.query,
    200,
  );
  queue.push({
    event_name: eventName,
    occurred_at: new Date().toISOString(),
    anonymous_id: session.anonymousId,
    session_id: session.sessionId,
    pathname,
    referrer: clipText(win?.document?.referrer, 400),
    utm_source: session.utmSource,
    utm_medium: session.utmMedium,
    utm_campaign: session.utmCampaign,
    utm_term: session.utmTerm,
    utm_content: session.utmContent,
    entity_type: clipText(payload.entity_type ?? payload.entityType, 40),
    entity_id: clipId(payload.entity_id ?? payload.entityId),
    offer_id: clipId(payload.offerId ?? payload.offer_id),
    store_id: clipId(payload.storeId ?? payload.store_id),
    category: clipText(payload.category, 80),
    search_query: searchQuery,
    properties: {
      ...properties,
      search_query_normalized: normalizeSearchQuery(searchQuery),
    },
    schema_version: ANALYTICS_SCHEMA_VERSION,
  });
  if (queue.length >= MAX_BATCH) {
    flush();
    return;
  }
  flushTimer ??= setTimeout(flush, FLUSH_DELAY_MS);
}

export function trackEvent(name: string, payload: TrackEventPayload = {}): void {
  try {
    if (!isBrowser()) return;
    const canonical = toCanonicalEventName(name);
    if (!canonical) return;
    enqueue(canonical, payload);
  } catch {
    /* tracking must never break the UI */
  }
}

export function trackPageView(pathname?: string, payload: TrackEventPayload = {}): void {
  const win = getBrowserWindow();
  trackEvent("page_view", {
    ...payload,
    pathname: pathname ?? win?.location.pathname ?? "/",
  });
}

export function trackSearch(input: {
  query: string;
  resultCount?: number | null;
  pathname?: string;
  storeId?: string | null;
  category?: string | null;
}): void {
  const query = input.query.trim();
  if (!query) return;
  const resultCount =
    typeof input.resultCount === "number" && Number.isFinite(input.resultCount)
      ? Math.max(0, Math.floor(input.resultCount))
      : null;
  trackEvent("search_performed", {
    query,
    search_query: query,
    result_count: resultCount,
    pathname: input.pathname,
    storeId: input.storeId ?? null,
    category: input.category ?? null,
  });
  if (resultCount === 0) {
    trackEvent("search_zero_results", {
      query,
      search_query: query,
      result_count: 0,
      pathname: input.pathname,
    });
  }
}

export function trackOfferInteraction(
  kind: "impression" | "view" | "click" | "search_result_click",
  payload: {
    offerId: string;
    storeId?: string | null;
    category?: string | null;
    placement?: string | null;
    searchQuery?: string | null;
    sponsored?: boolean;
    pathname?: string | null;
    [key: string]: unknown;
  },
): void {
  const offerId = clipId(payload.offerId);
  if (!offerId) return;
  const name: CanonicalEventName =
    kind === "impression"
      ? "offer_impression"
      : kind === "view"
        ? "offer_viewed"
        : kind === "search_result_click"
          ? "search_result_clicked"
          : "offer_clicked";
  trackEvent(name, { ...payload, offerId });
  if (kind === "click" && payload.searchQuery?.trim()) {
    trackEvent("search_result_clicked", { ...payload, offerId });
  }
}

export function flushAnalytics(): void {
  try {
    flush();
  } catch {
    /* ignore */
  }
}
