import "server-only";

import { getSupabaseAdmin } from "@/lib/supabaseAdmin";
import { analyticsRelationMissing } from "@/lib/analytics/ingest";
import {
  LIVE_POLL_SECONDS,
  LIVE_WINDOW_MS,
  probeAnalyticsTables,
  type AnalyticsDataStatus,
} from "@/lib/admin/analytics/shared";

export type LiveEventRow = {
  id: string;
  occurredAt: string;
  eventName: string;
  pathname: string | null;
  sessionId: string;
  searchQuery: string | null;
  offerId: string | null;
  storeId: string | null;
  category: string | null;
};

export type AdminLiveAnalytics = {
  status: AnalyticsDataStatus;
  error: string | null;
  activeWindowSeconds: number;
  pollSeconds: number;
  activeSessions: number;
  sampledBreakdowns: boolean;
  currentPages: { pathname: string; sessions: number }[];
  recentEvents: LiveEventRow[];
  recentSearches: LiveEventRow[];
  recentOfferActivity: LiveEventRow[];
  recentAddToList: LiveEventRow[];
  topStores: { storeId: string; events: number }[];
  topCategories: { category: string; events: number }[];
};

function mapRow(row: Record<string, unknown>): LiveEventRow {
  return {
    id: String(row.id),
    occurredAt: String(row.occurred_at),
    eventName: String(row.event_name),
    pathname: row.pathname ? String(row.pathname) : null,
    sessionId: String(row.session_id),
    searchQuery: row.search_query ? String(row.search_query) : null,
    offerId: row.offer_id ? String(row.offer_id) : null,
    storeId: row.store_id ? String(row.store_id) : null,
    category: row.category ? String(row.category) : null,
  };
}

export async function loadLiveAnalytics(now = new Date()): Promise<AdminLiveAnalytics> {
  const empty = (status: AnalyticsDataStatus, error: string | null): AdminLiveAnalytics => ({
    status,
    error,
    activeWindowSeconds: LIVE_WINDOW_MS / 1000,
    pollSeconds: LIVE_POLL_SECONDS,
    activeSessions: 0,
    sampledBreakdowns: false,
    currentPages: [],
    recentEvents: [],
    recentSearches: [],
    recentOfferActivity: [],
    recentAddToList: [],
    topStores: [],
    topCategories: [],
  });

  const probe = await probeAnalyticsTables();
  if (!probe.configured) return empty("not_configured", null);
  if (probe.error) return empty("error", "Live analytics query failed.");

  const sinceIso = new Date(now.getTime() - LIVE_WINDOW_MS).toISOString();
  const supabase = getSupabaseAdmin();
  const [eventsResult, activeResult] = await Promise.all([
    supabase
      .from("analytics_events")
      .select("id, occurred_at, event_name, pathname, session_id, search_query, offer_id, store_id, category", { count: "exact" })
      .gte("occurred_at", sinceIso)
      .order("occurred_at", { ascending: false })
      .limit(400),
    supabase
      .from("analytics_sessions")
      .select("session_id", { count: "exact", head: true })
      .gte("last_activity_at", sinceIso),
  ]);
  const { data, error, count } = eventsResult;

  if (error || activeResult.error) {
    if (analyticsRelationMissing(error) || analyticsRelationMissing(activeResult.error)) {
      return empty("not_configured", null);
    }
    return empty("error", "Live analytics query failed.");
  }

  const rows = (data ?? []).map((row) => mapRow(row));
  const pages = new Map<string, Set<string>>();
  const stores = new Map<string, number>();
  const categories = new Map<string, number>();
  for (const row of rows) {
    const path = row.pathname || "(unknown)";
    const set = pages.get(path) ?? new Set<string>();
    set.add(row.sessionId);
    pages.set(path, set);
    if (row.storeId) stores.set(row.storeId, (stores.get(row.storeId) ?? 0) + 1);
    if (row.category) categories.set(row.category, (categories.get(row.category) ?? 0) + 1);
  }

  return {
    status: rows.length > 0 ? "ok" : "empty",
    error: null,
    activeWindowSeconds: LIVE_WINDOW_MS / 1000,
    pollSeconds: LIVE_POLL_SECONDS,
    activeSessions: activeResult.count ?? 0,
    sampledBreakdowns: (count ?? 0) > rows.length,
    currentPages: [...pages.entries()]
      .map(([pathname, set]) => ({ pathname, sessions: set.size }))
      .sort((a, b) => b.sessions - a.sessions)
      .slice(0, 12),
    recentEvents: rows.slice(0, 40),
    recentSearches: rows.filter((row) => row.eventName === "search_performed" || row.eventName === "search_zero_results").slice(0, 15),
    recentOfferActivity: rows
      .filter((row) => row.eventName === "offer_clicked" || row.eventName === "offer_viewed" || row.eventName === "offer_impression")
      .slice(0, 15),
    recentAddToList: rows.filter((row) => row.eventName === "add_to_list").slice(0, 15),
    topStores: [...stores.entries()].map(([storeId, events]) => ({ storeId, events })).sort((a, b) => b.events - a.events).slice(0, 8),
    topCategories: [...categories.entries()].map(([category, events]) => ({ category, events })).sort((a, b) => b.events - a.events).slice(0, 8),
  };
}
