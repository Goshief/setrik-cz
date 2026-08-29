import "server-only";

import { getSupabaseAdmin } from "@/lib/supabaseAdmin";
import { analyticsRelationMissing } from "@/lib/analytics/ingest";
import { clampAnalyticsPagination, conversionFlagsFromEventNames, sessionDurationMs, sortJourneyEvents } from "@/lib/analytics/calculations";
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

const OUTCOME_EVENTS: Record<Exclude<JourneyFilters["outcome"], "" | undefined>, string[]> = {
  searched: ["search_performed", "search_zero_results"],
  offerClicked: ["offer_clicked", "search_result_clicked"],
  addedToList: ["add_to_list", "shopping_list_created"],
  planCreated: ["shopping_plan_created"],
  registered: ["registration_completed"],
};

async function matchingSessionIds(
  range: ResolvedAnalyticsRange,
  eventNames: string[],
): Promise<{ ids: Set<string>; truncated: boolean } | null> {
  const { data, error, count } = await getSupabaseAdmin()
    .from("analytics_events")
    .select("session_id", { count: "exact" })
    .in("event_name", eventNames)
    .gte("occurred_at", range.startIso)
    .lt("occurred_at", range.endIso)
    .limit(5000);
  if (error) return null;
  return {
    ids: new Set((data ?? []).map((row) => String(row.session_id))),
    truncated: (count ?? 0) > (data ?? []).length,
  };
}

export async function loadJourneys(
  range: ResolvedAnalyticsRange,
  filters: JourneyFilters,
): Promise<JourneyExplorerResult> {
  const pagination = clampAnalyticsPagination(filters.page, filters.pageSize, 25);
  const { page, pageSize } = pagination;
  const probe = await probeAnalyticsTables();
  if (!probe.configured) {
    return { status: "not_configured", error: null, rows: [], total: 0, page, pageSize };
  }

  const supabase = getSupabaseAdmin();
  const requiredSets: Set<string>[] = [];
  if (filters.eventName) {
    const matching = await matchingSessionIds(range, [filters.eventName]);
    if (matching == null) {
      return { status: "error", error: "Journey event filter failed.", rows: [], total: 0, page, pageSize };
    }
    if (matching.truncated) {
      return { status: "error", error: "Journey event filter exceeds the safe query bound; narrow the date range.", rows: [], total: 0, page, pageSize };
    }
    requiredSets.push(matching.ids);
  }
  if (filters.outcome) {
    const matching = await matchingSessionIds(range, OUTCOME_EVENTS[filters.outcome]);
    if (matching == null) {
      return { status: "error", error: "Journey outcome filter failed.", rows: [], total: 0, page, pageSize };
    }
    if (matching.truncated) {
      return { status: "error", error: "Journey outcome filter exceeds the safe query bound; narrow the date range.", rows: [], total: 0, page, pageSize };
    }
    requiredSets.push(matching.ids);
  }
  const eligibleIds = requiredSets.length
    ? [...requiredSets[0]!].filter((id) => requiredSets.every((set) => set.has(id)))
    : null;
  if (eligibleIds?.length === 0) {
    return { status: "empty", error: null, rows: [], total: 0, page, pageSize };
  }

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
  if (eligibleIds) sessionQuery = sessionQuery.in("session_id", eligibleIds);

  const { from } = pagination;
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
    const eventQuery = supabase
      .from("analytics_events")
      .select("id, session_id, occurred_at, event_name, pathname, offer_id, search_query, properties", { count: "exact" })
      .in("session_id", ids)
      .order("occurred_at", { ascending: true })
      .limit(2000);
    const events = await eventQuery;
    if (events.error) {
      return { status: "error", error: "Journey timeline query failed.", rows: [], total: 0, page, pageSize };
    }
    if ((events.count ?? 0) > (events.data ?? []).length) {
      return { status: "error", error: "Journey timelines exceed the safe query bound; reduce the page size.", rows: [], total: 0, page, pageSize };
    }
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
