import "server-only";

import { getSupabaseAdmin } from "@/lib/supabaseAdmin";
import { analyticsRelationMissing } from "@/lib/analytics/ingest";
import { computeFunnel, percentChange, rate } from "@/lib/analytics/calculations";
import type { ResolvedAnalyticsRange } from "@/lib/analytics/dateRange";
import { probeAnalyticsTables, type AnalyticsDataStatus } from "@/lib/admin/analytics/shared";

export type ComparisonMetric = {
  id: string;
  label: string;
  value: number | null;
  previous: number | null;
  change: number | null;
};

export type AdminAnalyticsOverview = {
  status: AnalyticsDataStatus;
  error: string | null;
  rangeLabel: string;
  startIso: string;
  endIso: string;
  traffic: ComparisonMetric[];
  engagement: ComparisonMetric[];
  conversion: ComparisonMetric[];
  search: ComparisonMetric[];
  topQueries: { query: string; searches: number }[];
};

type CountRow = { event_name: string; event_count: number; session_count: number; visitor_count: number };

function metric(
  id: string,
  label: string,
  current: number | null,
  previous: number | null,
): ComparisonMetric {
  return {
    id,
    label,
    value: current,
    previous,
    change: current == null ? null : percentChange(current, previous),
  };
}

function pick(rows: CountRow[] | null, name: string): { events: number; sessions: number; visitors: number } {
  const row = rows?.find((item) => item.event_name === name);
  return {
    events: Number(row?.event_count ?? 0),
    sessions: Number(row?.session_count ?? 0),
    visitors: Number(row?.visitor_count ?? 0),
  };
}

async function eventCounts(fromIso: string, toIso: string): Promise<CountRow[] | null> {
  const supabase = getSupabaseAdmin();
  const rpc = await supabase.rpc("analytics_event_counts", {
    p_from: fromIso,
    p_to: toIso,
  });
  if (!rpc.error && Array.isArray(rpc.data)) {
    return rpc.data as CountRow[];
  }
  if (rpc.error && analyticsRelationMissing(rpc.error)) return null;
  const fallback = await supabase
    .from("analytics_events")
    .select("event_name, session_id, anonymous_id")
    .gte("occurred_at", fromIso)
    .lt("occurred_at", toIso)
    .limit(20000);
  if (fallback.error) {
    if (analyticsRelationMissing(fallback.error)) return null;
    throw new Error(fallback.error.message);
  }
  const map = new Map<string, { events: number; sessions: Set<string>; visitors: Set<string> }>();
  for (const row of fallback.data ?? []) {
    const name = String(row.event_name);
    const bucket = map.get(name) ?? { events: 0, sessions: new Set<string>(), visitors: new Set<string>() };
    bucket.events += 1;
    if (row.session_id) bucket.sessions.add(String(row.session_id));
    if (row.anonymous_id) bucket.visitors.add(String(row.anonymous_id));
    map.set(name, bucket);
  }
  return [...map.entries()].map(([event_name, bucket]) => ({
    event_name,
    event_count: bucket.events,
    session_count: bucket.sessions.size,
    visitor_count: bucket.visitors.size,
  }));
}

async function sessionStats(fromIso: string, toIso: string): Promise<{
  sessions: number;
  returning: number;
  newVisitors: number;
} | null> {
  const supabase = getSupabaseAdmin();
  const rpc = await supabase.rpc("analytics_session_counts", {
    p_from: fromIso,
    p_to: toIso,
  });
  if (!rpc.error && Array.isArray(rpc.data)) {
    const row = rpc.data[0] as
      | {
          session_count?: number;
          new_visitor_count?: number;
          returning_visitor_count?: number;
        }
      | undefined;
    return {
      sessions: Number(row?.session_count ?? 0),
      newVisitors: Number(row?.new_visitor_count ?? 0),
      returning: Number(row?.returning_visitor_count ?? 0),
    };
  }
  if (rpc.error && analyticsRelationMissing(rpc.error)) return null;

  // Compatibility fallback while the additive session-count RPC is rolling out.
  const { data, error } = await supabase
    .from("analytics_sessions")
    .select("session_id, is_returning")
    .gte("started_at", fromIso)
    .lt("started_at", toIso)
    .limit(5000);
  if (error) {
    if (analyticsRelationMissing(error)) return null;
    throw new Error(error.message);
  }
  const rows = data ?? [];
  return {
    sessions: rows.length,
    returning: rows.filter((row) => row.is_returning === true).length,
    newVisitors: rows.filter((row) => row.is_returning !== true).length,
  };
}

async function topQueries(fromIso: string, toIso: string): Promise<{ query: string; searches: number }[]> {
  const supabase = getSupabaseAdmin();
  const rpc = await supabase.rpc("analytics_search_query_stats", {
    p_from: fromIso,
    p_to: toIso,
    p_limit: 8,
  });
  if (!rpc.error && Array.isArray(rpc.data)) {
    return (rpc.data as { query_normalized: string; search_count: number }[]).map((row) => ({
      query: row.query_normalized,
      searches: Number(row.search_count ?? 0),
    }));
  }
  return [];
}

function pack(
  current: CountRow[] | null,
  previous: CountRow[] | null,
  currentSessions: { sessions: number; returning: number; newVisitors: number } | null,
  previousSessions: { sessions: number; returning: number; newVisitors: number } | null,
): Omit<AdminAnalyticsOverview, "status" | "error" | "rangeLabel" | "startIso" | "endIso" | "topQueries"> {
  const pageViews = pick(current, "page_view");
  const prevPageViews = pick(previous, "page_view");
  const searches = pick(current, "search_performed");
  const prevSearches = pick(previous, "search_performed");
  const zero = pick(current, "search_zero_results");
  const prevZero = pick(previous, "search_zero_results");
  const offerViews = pick(current, "offer_viewed");
  const prevOfferViews = pick(previous, "offer_viewed");
  const offerClicks = pick(current, "offer_clicked");
  const prevOfferClicks = pick(previous, "offer_clicked");
  const add = pick(current, "add_to_list");
  const prevAdd = pick(previous, "add_to_list");
  const plans = pick(current, "shopping_plan_created");
  const prevPlans = pick(previous, "shopping_plan_created");
  const lists = pick(current, "shopping_list_created");
  const prevLists = pick(previous, "shopping_list_created");
  const sessions = currentSessions?.sessions ?? pageViews.sessions;
  const prevSessionCount = previousSessions?.sessions ?? prevPageViews.sessions;
  const visitors = Math.max(pageViews.visitors, currentSessions?.newVisitors ?? 0);
  const prevVisitors = Math.max(prevPageViews.visitors, previousSessions?.newVisitors ?? 0);

  const discovery = computeFunnel([
    { eventName: "session_started", sessions },
    { eventName: "search_performed", sessions: searches.sessions },
    { eventName: "offer_clicked", sessions: offerClicks.sessions },
    { eventName: "add_to_list", sessions: add.sessions },
  ]);

  return {
    traffic: [
      metric("visitors", "Návštěvníci", visitors, prevVisitors),
      metric("sessions", "Relace", sessions, prevSessionCount),
      metric("page_views", "Zobrazení stránek", pageViews.events, prevPageViews.events),
      metric("pages_per_session", "Stránky / relace", rate(pageViews.events, sessions), rate(prevPageViews.events, prevSessionCount)),
      metric("new_visitors", "Noví", currentSessions?.newVisitors ?? null, previousSessions?.newVisitors ?? null),
      metric("returning_visitors", "Vracející se", currentSessions?.returning ?? null, previousSessions?.returning ?? null),
    ],
    engagement: [
      metric("searches", "Hledání", searches.events, prevSearches.events),
      metric("offer_views", "Zobrazení nabídek", offerViews.events, prevOfferViews.events),
      metric("offer_clicks", "Kliknutí na nabídky", offerClicks.events, prevOfferClicks.events),
      metric("add_to_list", "Přidání do seznamu", add.events, prevAdd.events),
      metric("plans", "Plány nákupu", plans.events, prevPlans.events),
    ],
    conversion: [
      metric("visitor_to_search", "Návštěva → hledání", rate(searches.sessions, sessions), rate(prevSearches.sessions, prevSessionCount)),
      metric("search_to_offer", "Hledání → nabídka", rate(offerClicks.sessions, searches.sessions), rate(prevOfferClicks.sessions, prevSearches.sessions)),
      metric("offer_to_list", "Nabídka → seznam", rate(add.sessions, offerClicks.sessions), rate(prevAdd.sessions, prevOfferClicks.sessions)),
      metric("session_to_list", "Relace → seznam", rate(lists.sessions || add.sessions, sessions), rate(prevLists.sessions || prevAdd.sessions, prevSessionCount)),
      metric("session_to_plan", "Relace → plán", rate(plans.sessions, sessions), rate(prevPlans.sessions, prevSessionCount)),
      metric("registration", "Dokončená registrace", rate(pick(current, "registration_completed").sessions, pick(current, "registration_started").sessions), rate(pick(previous, "registration_completed").sessions, pick(previous, "registration_started").sessions)),
    ],
    search: [
      metric("search_total", "Hledání", searches.events, prevSearches.events),
      metric("zero_result_rate", "Míra nulových výsledků", rate(zero.events, searches.events), rate(prevZero.events, prevSearches.events)),
      metric("discovery_conversion", "Funnel objevování", discovery.overallConversion, null),
    ],
  };
}

export async function loadAnalyticsOverview(
  range: ResolvedAnalyticsRange,
): Promise<AdminAnalyticsOverview> {
  const probe = await probeAnalyticsTables();
  if (!probe.configured) {
    return {
      status: "not_configured",
      error: null,
      rangeLabel: range.label,
      startIso: range.startIso,
      endIso: range.endIso,
      traffic: [],
      engagement: [],
      conversion: [],
      search: [],
      topQueries: [],
    };
  }
  if (probe.error) {
    return {
      status: "error",
      error: "Analytics query failed.",
      rangeLabel: range.label,
      startIso: range.startIso,
      endIso: range.endIso,
      traffic: [],
      engagement: [],
      conversion: [],
      search: [],
      topQueries: [],
    };
  }

  try {
    const [current, previous, currentSessions, previousSessions, queries] = await Promise.all([
      eventCounts(range.startIso, range.endIso),
      eventCounts(range.previousStartIso, range.previousEndIso),
      sessionStats(range.startIso, range.endIso),
      sessionStats(range.previousStartIso, range.previousEndIso),
      topQueries(range.startIso, range.endIso),
    ]);
    const packed = pack(current ?? [], previous ?? [], currentSessions, previousSessions);
    const hasData = packed.traffic.some((item) => (item.value ?? 0) > 0) || packed.engagement.some((item) => (item.value ?? 0) > 0);
    return {
      status: hasData ? "ok" : "empty",
      error: null,
      rangeLabel: range.label,
      startIso: range.startIso,
      endIso: range.endIso,
      ...packed,
      topQueries: queries,
    };
  } catch {
    return {
      status: "error",
      error: "Analytics query failed.",
      rangeLabel: range.label,
      startIso: range.startIso,
      endIso: range.endIso,
      traffic: [],
      engagement: [],
      conversion: [],
      search: [],
      topQueries: [],
    };
  }
}
