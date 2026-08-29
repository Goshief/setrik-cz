import "server-only";

import { getSupabaseAdmin } from "@/lib/supabaseAdmin";
import { analyticsRelationMissing } from "@/lib/analytics/ingest";
import { computeFunnel, type FunnelResult } from "@/lib/analytics/calculations";
import type { ResolvedAnalyticsRange } from "@/lib/analytics/dateRange";
import {
  findFunnel,
  PREDEFINED_FUNNELS,
  probeAnalyticsTables,
  type AnalyticsDataStatus,
} from "@/lib/admin/analytics/shared";

export type FunnelSegment = {
  storeId?: string;
  device?: string;
  source?: string;
  medium?: string;
  visitorType?: "new" | "returning" | "";
};

export type FunnelBreakdownRow = {
  key: string;
  label: string;
  sessions: number;
};

export type AdminFunnelReport = {
  status: AnalyticsDataStatus;
  error: string | null;
  funnelId: string;
  name: string;
  description: string;
  result: FunnelResult;
  breakdowns: {
    page: FunnelBreakdownRow[];
    device: FunnelBreakdownRow[];
    source: FunnelBreakdownRow[];
    store: FunnelBreakdownRow[];
    category: FunnelBreakdownRow[];
  };
  exitPages: { pathname: string; sessions: number }[];
  breakdownsSampled: boolean;
  available: { id: string; name: string; description: string }[];
};

async function funnelCounts(
  range: ResolvedAnalyticsRange,
  steps: readonly string[],
  segment: FunnelSegment,
): Promise<{ event_name: string; sessions: number }[] | null> {
  const supabase = getSupabaseAdmin();
  const rpc = await supabase.rpc("analytics_funnel_counts", {
    p_from: range.startIso,
    p_to: range.endIso,
    p_steps: [...steps],
    p_store_id: segment.storeId || null,
    p_device_category: segment.device || null,
    p_utm_source: segment.source || null,
    p_utm_medium: segment.medium || null,
    p_visitor_type: segment.visitorType || null,
  });
  if (!rpc.error && Array.isArray(rpc.data)) {
    return (rpc.data as { event_name: string; sessions: number }[]).map((row) => ({
      event_name: row.event_name,
      sessions: Number(row.sessions ?? 0),
    }));
  }
  if (rpc.error && analyticsRelationMissing(rpc.error)) return null;
  if (rpc.error) throw new Error("analytics_funnel_counts_failed");
  return [];
}

async function groupDimension(
  range: ResolvedAnalyticsRange,
  eventName: string,
  column: "pathname" | "device_category" | "utm_source" | "store_id" | "category",
): Promise<{ rows: FunnelBreakdownRow[]; sampled: boolean }> {
  const supabase = getSupabaseAdmin();
  const { data, error, count } = await supabase
    .from("analytics_events")
    .select(`${column}, session_id`, { count: "exact" })
    .eq("event_name", eventName)
    .gte("occurred_at", range.startIso)
    .lt("occurred_at", range.endIso)
    .limit(5000);
  if (error) throw new Error("analytics_funnel_breakdown_failed");
  const map = new Map<string, Set<string>>();
  for (const row of data ?? []) {
    const key = String((row as Record<string, unknown>)[column] ?? "").trim() || "(unknown)";
    const set = map.get(key) ?? new Set<string>();
    set.add(String(row.session_id));
    map.set(key, set);
  }
  return {
    rows: [...map.entries()]
      .map(([key, set]) => ({ key, label: key, sessions: set.size }))
      .sort((a, b) => b.sessions - a.sessions)
      .slice(0, 8),
    sampled: (count ?? 0) > (data ?? []).length,
  };
}

export async function loadFunnelReport(
  range: ResolvedAnalyticsRange,
  funnelId: string | null,
  segment: FunnelSegment,
): Promise<AdminFunnelReport> {
  const funnel = findFunnel(funnelId);
  const available = PREDEFINED_FUNNELS.map((item) => ({
    id: item.id,
    name: item.name,
    description: item.description,
  }));
  const probe = await probeAnalyticsTables();
  if (!probe.configured) {
    return {
      status: "not_configured",
      error: null,
      funnelId: funnel.id,
      name: funnel.name,
      description: funnel.description,
      result: { steps: [], overallConversion: null },
      breakdowns: { page: [], device: [], source: [], store: [], category: [] },
      exitPages: [],
      breakdownsSampled: false,
      available,
    };
  }

  try {
    const [counts, exitRpc] = await Promise.all([
      funnelCounts(range, funnel.steps, segment),
      getSupabaseAdmin().rpc("analytics_exit_pages", {
        p_from: range.startIso,
        p_to: range.endIso,
        p_limit: 15,
      }),
    ]);
    if (counts == null) {
      return {
        status: "not_configured",
        error: null,
        funnelId: funnel.id,
        name: funnel.name,
        description: funnel.description,
        result: { steps: [], overallConversion: null },
        breakdowns: { page: [], device: [], source: [], store: [], category: [] },
        exitPages: [],
        breakdownsSampled: false,
        available,
      };
    }
    const result = computeFunnel(counts.map((row) => ({ eventName: row.event_name, sessions: row.sessions })));
    const dropStep = funnel.steps[Math.max(0, funnel.steps.length - 2)] ?? funnel.steps[0];
    const [page, device, source, store, category] = await Promise.all([
      groupDimension(range, dropStep, "pathname"),
      groupDimension(range, dropStep, "device_category"),
      groupDimension(range, dropStep, "utm_source"),
      groupDimension(range, dropStep, "store_id"),
      groupDimension(range, dropStep, "category"),
    ]);
    const exitPages = Array.isArray(exitRpc.data)
      ? (exitRpc.data as { pathname: string; sessions: number }[]).map((row) => ({
          pathname: row.pathname,
          sessions: Number(row.sessions ?? 0),
        }))
      : [];
    const hasData = result.steps.some((step) => step.entered > 0);
    return {
      status: hasData ? "ok" : "empty",
      error: null,
      funnelId: funnel.id,
      name: funnel.name,
      description: funnel.description,
      result,
      breakdowns: {
        page: page.rows,
        device: device.rows,
        source: source.rows,
        store: store.rows,
        category: category.rows,
      },
      exitPages,
      breakdownsSampled: [page, device, source, store, category].some((item) => item.sampled),
      available,
    };
  } catch {
    return {
      status: "error",
      error: "Funnel query failed.",
      funnelId: funnel.id,
      name: funnel.name,
      description: funnel.description,
      result: { steps: [], overallConversion: null },
      breakdowns: { page: [], device: [], source: [], store: [], category: [] },
      exitPages: [],
      breakdownsSampled: false,
      available,
    };
  }
}
