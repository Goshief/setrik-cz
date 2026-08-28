import "server-only";

import { getSupabaseAdmin } from "@/lib/supabaseAdmin";
import { analyticsRelationMissing } from "@/lib/analytics/ingest";
import { conversionFlagsFromEventNames, sessionDurationMs, sortJourneyEvents } from "@/lib/analytics/calculations";
import { sanitizeProperties } from "@/lib/analytics/sanitize";
import type { ResolvedAnalyticsRange } from "@/lib/analytics/dateRange";
import { probeAnalyticsTables, type AnalyticsDataStatus } from "@/lib/admin/analytics/shared";

export type JourneyFilters = {
  sessionId?: string;
  authState?: "anonymous" | "authenticated" | "";
  eventName?: string;
  outcome?: "searched" | "offerClicked" | "addedToList" | "planCreated" | "registered" | "";
  page: number;
  pageSize: number;
};

export type JourneyEvent = {
  id: string;
  occurredAt: string;
  eventName: string;
  pathname: string | null;
  offerId: string | null;
  searchQuery: string | null;
  properties: Record<string, unknown>;
};

export type JourneySession = {
  sessionId: string;
  anonymousId: string;
  authenticatedUserId: string | null;
  startedAt: string;
  lastActivityAt: string;
  durationMs: number | null;
  eventCount: number;
  landingPathname: string | null;
  lastPathname: string | null;
  source: string | null;
  medium: string | null;
  flags: ReturnType<typeof conversionFlagsFromEventNames>;
  events: JourneyEvent[];
};

export type JourneyExplorerResult = {
  status: AnalyticsDataStatus;
  error: string | null;
  rows: JourneySession[];
  total: number;
  page: number;
  pageSize: number;
};

export async function loadJourneys(
  range: ResolvedAnalyticsRange,
  filters: JourneyFilters,
): Promise<JourneyExplorerResult> {
  const page = Math.max(1, filters.page);
  const pageSize = Math.min(25, Math.max(1, filters.pageSize));
  const probe = await probeAnalyticsTables();
  if (!probe.configured) {
    return { status: "not_configured", error: null, rows: [], total: 0, page, pageSize };
  }

  const supabase = getSupabaseAdmin();
  let sessionQuery = supabase
    .from("analytics_sessions")
    .select(
      "session_id, anonymous_id, authenticated_user_id, started_at, last_activity_at, landing_pathname, last_pathname, utm_source, utm_medium, event_count",
      { count: "exact" },
    )
    .gte("started_at", range.startIso)
    .lt("started_at", range.endIso)
    .order("started_at", { ascending: false });

  if (filters.sessionId) sessionQuery = sessionQuery.eq("session_id", filters.sessionId);
  if (filters.authState === "authenticated") sessionQuery = sessionQuery.not("authenticated_user_id", "is", null);
  if (filters.authState === "anonymous") sessionQuery = sessionQuery.is("authenticated_user_id", null);

  const from = (page - 1) * pageSize;
  const { data, error, count } = await sessionQuery.range(from, from + pageSize - 1);
  if (error) {
    if (analyticsRelationMissing(error)) {
      return { status: "not_configured", error: null, rows: [], total: 0, page, pageSize };
    }
    return { status: "error", error: "Journey query failed.", rows: [], total: 0, page, pageSize };
  }

  const sessions = data ?? [];
  const ids = sessions.map((row) => String(row.session_id));
  let eventsBySession = new Map<string, JourneyEvent[]>();
  if (ids.length > 0) {
    let eventQuery = supabase
      .from("analytics_events")
      .select("id, session_id, occurred_at, event_name, pathname, offer_id, search_query, properties")
      .in("session_id", ids)
      .order("occurred_at", { ascending: true })
      .limit(2000);
    if (filters.eventName) eventQuery = eventQuery.eq("event_name", filters.eventName);
    const events = await eventQuery;
    if (!events.error) {
      const grouped = new Map<string, JourneyEvent[]>();
      for (const row of events.data ?? []) {
        const item: JourneyEvent = {
          id: String(row.id),
          occurredAt: String(row.occurred_at),
          eventName: String(row.event_name),
          pathname: row.pathname ? String(row.pathname) : null,
          offerId: row.offer_id ? String(row.offer_id) : null,
          searchQuery: row.search_query ? String(row.search_query) : null,
          properties: sanitizeProperties(row.properties ?? {}),
        };
        const list = grouped.get(String(row.session_id)) ?? [];
        list.push(item);
        grouped.set(String(row.session_id), list);
      }
      eventsBySession = grouped;
    }
  }

  const rows: JourneySession[] = sessions.map((row) => {
    const events = sortJourneyEvents(eventsBySession.get(String(row.session_id)) ?? []);
    const flags = conversionFlagsFromEventNames(events.map((item) => item.eventName));
    return {
      sessionId: String(row.session_id),
      anonymousId: String(row.anonymous_id),
      authenticatedUserId: row.authenticated_user_id ? String(row.authenticated_user_id) : null,
      startedAt: String(row.started_at),
      lastActivityAt: String(row.last_activity_at),
      durationMs: sessionDurationMs(String(row.started_at), String(row.last_activity_at)),
      eventCount: events.length || Number(row.event_count ?? 0),
      landingPathname: row.landing_pathname ? String(row.landing_pathname) : null,
      lastPathname: row.last_pathname ? String(row.last_pathname) : null,
      source: row.utm_source ? String(row.utm_source) : null,
      medium: row.utm_medium ? String(row.utm_medium) : null,
      flags,
      events,
    };
  }).filter((row) => {
    if (!filters.outcome) return true;
    return row.flags[filters.outcome] === true;
  });

  return {
    status: rows.length === 0 ? "empty" : "ok",
    error: null,
    rows,
    total: count ?? rows.length,
    page,
    pageSize,
  };
}
