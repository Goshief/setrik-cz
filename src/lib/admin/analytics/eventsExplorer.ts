import "server-only";

import { getSupabaseAdmin } from "@/lib/supabaseAdmin";
import { analyticsRelationMissing } from "@/lib/analytics/ingest";
import { sanitizeProperties } from "@/lib/analytics/sanitize";
import { clampAnalyticsPagination } from "@/lib/analytics/calculations";
import { safeCsvCell } from "@/lib/analytics/csv";
import type { ResolvedAnalyticsRange } from "@/lib/analytics/dateRange";
import { EVENT_EXPORT_MAX_ROWS, probeAnalyticsTables, type AnalyticsDataStatus } from "@/lib/admin/analytics/shared";
import { sanitizeIlikeQuery } from "@/lib/admin/queryState";

export type EventExplorerFilters = {
  eventName?: string;
  pathname?: string;
  sessionId?: string;
  authState?: "anonymous" | "authenticated" | "";
  storeId?: string;
  category?: string;
  offerId?: string;
  searchQuery?: string;
  page: number;
  pageSize: number;
};

export type EventExplorerRow = {
  id: string;
  occurredAt: string;
  eventName: string;
  pathname: string | null;
  sessionId: string;
  anonymousId: string;
  authenticatedUserId: string | null;
  entityType: string | null;
  entityId: string | null;
  offerId: string | null;
  storeId: string | null;
  category: string | null;
  searchQuery: string | null;
  properties: Record<string, unknown>;
};

export type EventExplorerResult = {
  status: AnalyticsDataStatus;
  error: string | null;
  rows: EventExplorerRow[];
  total: number;
  page: number;
  pageSize: number;
};

function mapRow(row: Record<string, unknown>): EventExplorerRow {
  return {
    id: String(row.id),
    occurredAt: String(row.occurred_at),
    eventName: String(row.event_name),
    pathname: row.pathname ? String(row.pathname) : null,
    sessionId: String(row.session_id),
    anonymousId: String(row.anonymous_id),
    authenticatedUserId: row.authenticated_user_id ? String(row.authenticated_user_id) : null,
    entityType: row.entity_type ? String(row.entity_type) : null,
    entityId: row.entity_id ? String(row.entity_id) : null,
    offerId: row.offer_id ? String(row.offer_id) : null,
    storeId: row.store_id ? String(row.store_id) : null,
    category: row.category ? String(row.category) : null,
    searchQuery: row.search_query ? String(row.search_query) : null,
    properties: sanitizeProperties(row.properties ?? {}),
  };
}

export async function loadEventExplorer(
  range: ResolvedAnalyticsRange,
  filters: EventExplorerFilters,
): Promise<EventExplorerResult> {
  const probe = await probeAnalyticsTables();
  const pagination = clampAnalyticsPagination(filters.page, filters.pageSize, 50);
  const { page, pageSize } = pagination;
  if (!probe.configured) {
    return { status: "not_configured", error: null, rows: [], total: 0, page, pageSize };
  }
  if (probe.error) {
    return { status: "error", error: "Event explorer query failed.", rows: [], total: 0, page, pageSize };
  }

  const supabase = getSupabaseAdmin();
  const { from, to } = pagination;
  let query = supabase
    .from("analytics_events")
    .select(
      "id, occurred_at, event_name, pathname, session_id, anonymous_id, authenticated_user_id, entity_type, entity_id, offer_id, store_id, category, search_query, properties",
      { count: "exact" },
    )
    .gte("occurred_at", range.startIso)
    .lt("occurred_at", range.endIso);
  if (filters.eventName) query = query.eq("event_name", filters.eventName);
  if (filters.pathname) query = query.eq("pathname", filters.pathname);
  if (filters.sessionId) query = query.eq("session_id", filters.sessionId);
  if (filters.storeId) query = query.eq("store_id", filters.storeId);
  if (filters.category) query = query.eq("category", filters.category);
  if (filters.offerId) query = query.eq("offer_id", filters.offerId);
  if (filters.authState === "authenticated") {
    query = query.not("authenticated_user_id", "is", null);
  }
  if (filters.authState === "anonymous") {
    query = query.is("authenticated_user_id", null);
  }
  const searchNeedle = sanitizeIlikeQuery(filters.searchQuery ?? "", 80);
  if (searchNeedle) {
    query = query.ilike(
      "search_query_normalized",
      `%${searchNeedle.toLocaleLowerCase("cs-CZ")}%`,
    );
  }
  const paginated = query
    .order("occurred_at", { ascending: false })
    .range(from, to);

  const { data, error, count } = await paginated;
  if (error) {
    if (analyticsRelationMissing(error)) {
      return { status: "not_configured", error: null, rows: [], total: 0, page, pageSize };
    }
    return { status: "error", error: "Event explorer query failed.", rows: [], total: 0, page, pageSize };
  }
  const rows = (data ?? []).map((row) => mapRow(row as Record<string, unknown>));
  return {
    status: rows.length === 0 ? "empty" : "ok",
    error: null,
    rows,
    total: count ?? rows.length,
    page,
    pageSize,
  };
}

export async function exportEventExplorerCsv(
  range: ResolvedAnalyticsRange,
  filters: EventExplorerFilters,
): Promise<{ status: AnalyticsDataStatus; csv: string; error: string | null }> {
  const result = await loadEventExplorer(range, {
    ...filters,
    page: 1,
    pageSize: Math.min(EVENT_EXPORT_MAX_ROWS, 50),
  });
  if (result.status !== "ok" && result.status !== "empty") {
    return { status: result.status, csv: "", error: result.error };
  }
  const supabase = getSupabaseAdmin();
  let query = supabase
    .from("analytics_events")
    .select(
      "id, occurred_at, event_name, pathname, session_id, anonymous_id, authenticated_user_id, offer_id, store_id, category, search_query",
    )
    .gte("occurred_at", range.startIso)
    .lt("occurred_at", range.endIso);
  if (filters.eventName) query = query.eq("event_name", filters.eventName);
  if (filters.pathname) query = query.eq("pathname", filters.pathname);
  if (filters.sessionId) query = query.eq("session_id", filters.sessionId);
  if (filters.storeId) query = query.eq("store_id", filters.storeId);
  if (filters.category) query = query.eq("category", filters.category);
  if (filters.offerId) query = query.eq("offer_id", filters.offerId);
  if (filters.authState === "authenticated") {
    query = query.not("authenticated_user_id", "is", null);
  }
  if (filters.authState === "anonymous") {
    query = query.is("authenticated_user_id", null);
  }
  const searchNeedle = sanitizeIlikeQuery(filters.searchQuery ?? "", 80);
  if (searchNeedle) {
    query = query.ilike(
      "search_query_normalized",
      `%${searchNeedle.toLocaleLowerCase("cs-CZ")}%`,
    );
  }
  const exported = query
    .order("occurred_at", { ascending: false })
    .limit(EVENT_EXPORT_MAX_ROWS);
  const { data, error } = await exported;
  if (error) {
    return { status: "error", csv: "", error: "Export failed." };
  }
  const header = [
    "occurred_at",
    "event_name",
    "pathname",
    "session_id",
    "anonymous_id",
    "authenticated_user_id",
    "offer_id",
    "store_id",
    "category",
    "search_query",
  ];
  const lines = [header.join(",")];
  for (const row of data ?? []) {
    const values = header.map((key) => {
      const value = (row as Record<string, unknown>)[key];
      return safeCsvCell(value);
    });
    lines.push(values.join(","));
  }
  return { status: "ok", csv: `${lines.join("\n")}\n`, error: null };
}
