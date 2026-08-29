import "server-only";

import { getSupabaseAdmin } from "@/lib/supabaseAdmin";
import { analyticsRelationMissing } from "@/lib/analytics/ingest";
import { rate, searchRates } from "@/lib/analytics/calculations";
import type { ResolvedAnalyticsRange } from "@/lib/analytics/dateRange";
import { probeAnalyticsTables, type AnalyticsDataStatus } from "@/lib/admin/analytics/shared";

export type SearchQueryRow = {
  query: string;
  searchCount: number;
  sessionCount: number;
  zeroResultCount: number;
  clickCount: number;
  addToListCount: number;
  zeroResultRate: number | null;
  ctr: number | null;
  addToListRate: number | null;
};

export type SearchQueryDetail = SearchQueryRow & {
  topOffers: { offerId: string; clicks: number }[];
  topStores: { storeId: string; clicks: number }[];
  resultCountDistribution: { resultCount: number; searches: number }[];
  sampled: boolean;
};

export type AdminSearchIntelligence = {
  status: AnalyticsDataStatus;
  error: string | null;
  totals: {
    searches: number;
    uniqueSessions: number;
    zeroResults: number;
    zeroResultRate: number | null;
    searchToClick: number | null;
    searchToAdd: number | null;
  };
  topQueries: SearchQueryRow[];
  trending: SearchQueryRow[];
  noResults: SearchQueryRow[];
  highCtr: SearchQueryRow[];
  lowCtr: SearchQueryRow[];
  selected: SearchQueryDetail | null;
};

type RpcRow = {
  query_normalized: string;
  search_count: number;
  session_count: number;
  zero_result_count: number;
  click_count: number;
  add_to_list_count: number;
};

type TotalsRpcRow = {
  search_count: number;
  session_count: number;
  zero_result_count: number;
  click_count: number;
  add_to_list_count: number;
};

function toRow(row: RpcRow): SearchQueryRow {
  const searchCount = Number(row.search_count ?? 0);
  const mapped = {
    query: row.query_normalized,
    searchCount,
    sessionCount: Number(row.session_count ?? 0),
    zeroResultCount: Number(row.zero_result_count ?? 0),
    clickCount: Number(row.click_count ?? 0),
    addToListCount: Number(row.add_to_list_count ?? 0),
  };
  return { ...mapped, ...searchRates(mapped) };
}

export async function loadSearchIntelligence(
  range: ResolvedAnalyticsRange,
  selectedQuery?: string | null,
): Promise<AdminSearchIntelligence> {
  const empty = (status: AnalyticsDataStatus, error: string | null): AdminSearchIntelligence => ({
    status,
    error,
    totals: { searches: 0, uniqueSessions: 0, zeroResults: 0, zeroResultRate: null, searchToClick: null, searchToAdd: null },
    topQueries: [],
    trending: [],
    noResults: [],
    highCtr: [],
    lowCtr: [],
    selected: null,
  });

  const probe = await probeAnalyticsTables();
  if (!probe.configured) return empty("not_configured", null);
  if (probe.error) return empty("error", "Search intelligence query failed.");

  const supabase = getSupabaseAdmin();
  const [currentRpc, previousRpc, totalsRpc] = await Promise.all([
    supabase.rpc("analytics_search_query_stats", {
      p_from: range.startIso,
      p_to: range.endIso,
      p_limit: 80,
    }),
    supabase.rpc("analytics_search_query_stats", {
      p_from: range.previousStartIso,
      p_to: range.previousEndIso,
      p_limit: 80,
    }),
    supabase.rpc("analytics_search_totals", {
      p_from: range.startIso,
      p_to: range.endIso,
    }),
  ]);
  if (currentRpc.error || totalsRpc.error) {
    if (analyticsRelationMissing(currentRpc.error) || analyticsRelationMissing(totalsRpc.error)) {
      return empty("not_configured", null);
    }
    return empty("error", "Search intelligence query failed.");
  }

  const current = ((currentRpc.data ?? []) as RpcRow[]).map(toRow);
  const previous = new Map(((previousRpc.data ?? []) as RpcRow[]).map((row) => [row.query_normalized, Number(row.search_count ?? 0)]));
  const totals = ((totalsRpc.data ?? []) as TotalsRpcRow[])[0];
  const searches = Number(totals?.search_count ?? 0);
  const uniqueSessions = Number(totals?.session_count ?? 0);
  const zeroResults = Number(totals?.zero_result_count ?? 0);
  const clicks = Number(totals?.click_count ?? 0);
  const adds = Number(totals?.add_to_list_count ?? 0);

  const trending = current
    .map((row) => ({ row, delta: row.searchCount - (previous.get(row.query) ?? 0) }))
    .filter((item) => item.delta > 0)
    .sort((a, b) => b.delta - a.delta)
    .slice(0, 10)
    .map((item) => item.row);

  const selectedNorm = selectedQuery?.trim().toLocaleLowerCase("cs-CZ") ?? "";
  const selectedRow = selectedNorm ? current.find((row) => row.query === selectedNorm) ?? null : null;
  let selected: SearchQueryDetail | null = selectedRow
    ? { ...selectedRow, topOffers: [], topStores: [], resultCountDistribution: [], sampled: false }
    : null;
  if (selected) {
    const [attributedEvents, searchesForQuery] = await Promise.all([
      supabase
        .from("analytics_events")
        .select("offer_id, store_id, event_name", { count: "exact" })
        .eq("search_query_normalized", selected.query)
        .in("event_name", ["offer_clicked", "search_result_clicked"])
        .gte("occurred_at", range.startIso)
        .lt("occurred_at", range.endIso)
        .limit(1000),
      supabase
        .from("analytics_events")
        .select("properties", { count: "exact" })
        .eq("search_query_normalized", selected.query)
        .eq("event_name", "search_performed")
        .gte("occurred_at", range.startIso)
        .lt("occurred_at", range.endIso)
        .limit(1000),
    ]);
    if (attributedEvents.error || searchesForQuery.error) {
      return empty("error", "Search detail query failed.");
    }
    const offers = new Map<string, number>();
    const stores = new Map<string, number>();
    for (const row of attributedEvents.data ?? []) {
      if (row.offer_id) offers.set(String(row.offer_id), (offers.get(String(row.offer_id)) ?? 0) + 1);
      if (row.store_id) stores.set(String(row.store_id), (stores.get(String(row.store_id)) ?? 0) + 1);
    }
    const resultCounts = new Map<number, number>();
    for (const row of searchesForQuery.data ?? []) {
      const properties = row.properties;
      if (!properties || typeof properties !== "object" || Array.isArray(properties)) continue;
      const raw = (properties as Record<string, unknown>).result_count;
      if (typeof raw !== "number" || !Number.isFinite(raw) || raw < 0) continue;
      const count = Math.floor(raw);
      resultCounts.set(count, (resultCounts.get(count) ?? 0) + 1);
    }
    selected = {
      ...selected,
      topOffers: [...offers.entries()].map(([offerId, clicks]) => ({ offerId, clicks })).sort((a, b) => b.clicks - a.clicks).slice(0, 8),
      topStores: [...stores.entries()].map(([storeId, clicks]) => ({ storeId, clicks })).sort((a, b) => b.clicks - a.clicks).slice(0, 8),
      resultCountDistribution: [...resultCounts.entries()]
        .map(([resultCount, searches]) => ({ resultCount, searches }))
        .sort((a, b) => a.resultCount - b.resultCount),
      sampled:
        (attributedEvents.count ?? 0) > (attributedEvents.data ?? []).length ||
        (searchesForQuery.count ?? 0) > (searchesForQuery.data ?? []).length,
    };
  }

  return {
    status: current.length === 0 ? "empty" : "ok",
    error: null,
    totals: {
      searches,
      uniqueSessions,
      zeroResults,
      zeroResultRate: rate(zeroResults, searches),
      searchToClick: rate(clicks, searches),
      searchToAdd: rate(adds, searches),
    },
    topQueries: current.slice(0, 20),
    trending,
    noResults: current.filter((row) => row.zeroResultCount > 0).sort((a, b) => b.zeroResultCount - a.zeroResultCount).slice(0, 15),
    highCtr: current.filter((row) => row.searchCount >= 3 && (row.ctr ?? 0) >= 0.3).sort((a, b) => (b.ctr ?? 0) - (a.ctr ?? 0)).slice(0, 10),
    lowCtr: current.filter((row) => row.searchCount >= 3 && (row.ctr ?? 1) < 0.1).sort((a, b) => (a.ctr ?? 0) - (b.ctr ?? 0)).slice(0, 10),
    selected,
  };
}
