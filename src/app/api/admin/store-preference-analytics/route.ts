import { NextResponse } from "next/server";
import { requireAdminApi } from "@/lib/admin-guard";
import {
  buildStorePreferenceProfile,
  summarizeStorePreferenceAnalytics,
  type StorePreferenceSignal,
} from "@/lib/storePreferenceEngine";

function eventToSignal(row: {
  event_type: string | null;
  happened_at: string | null;
  payload: Record<string, unknown> | null;
}): StorePreferenceSignal | null {
  const payload = row.payload ?? {};
  const storeId = typeof payload.store_id === "string" ? payload.store_id : null;
  const viewerKey = typeof payload.viewer_key === "string" ? payload.viewer_key : null;
  if (!storeId || !viewerKey) return null;
  const runtimeType = typeof payload.runtime_event_type === "string" ? payload.runtime_event_type : row.event_type;
  const type =
    runtimeType === "add_to_cart"
      ? "add_to_cart"
      : runtimeType === "watchlist_add"
        ? "watchlist_save"
        : runtimeType === "export"
          ? "export"
          : runtimeType === "click" || runtimeType === "offer_clicked" || runtimeType === "cta_click"
            ? "click"
            : null;
  if (!type) return null;
  return {
    storeId,
    type,
    happenedAt: row.happened_at ?? new Date().toISOString(),
    source: typeof payload.source === "string" ? payload.source : null,
    sponsored: payload.sponsored === true || payload.badge_source === "runtime_sponsored",
  };
}

export async function GET(request: Request) {
  const guard = await requireAdminApi("/api/admin/store-preference-analytics", request);
  if (!guard.ok) return guard.response;

  const url = new URL(request.url);
  const limit = Math.min(Math.max(Number(url.searchParams.get("limit") ?? 1000), 100), 5000);
  const { data, error } = await guard.supabase
    .from("editorial_runtime_events")
    .select("event_type, happened_at, payload")
    .not("payload->>viewer_key", "is", null)
    .not("payload->>store_id", "is", null)
    .order("happened_at", { ascending: false })
    .limit(limit);

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  const byViewer = new Map<string, StorePreferenceSignal[]>();
  for (const row of (data ?? []) as Array<{ event_type: string | null; happened_at: string | null; payload: Record<string, unknown> | null }>) {
    const viewerKey = typeof row.payload?.viewer_key === "string" ? row.payload.viewer_key : null;
    const signal = eventToSignal(row);
    if (!viewerKey || !signal) continue;
    const list = byViewer.get(viewerKey) ?? [];
    list.push(signal);
    byViewer.set(viewerKey, list);
  }

  const profiles = [...byViewer.entries()].map(([viewerKey, signals]) =>
    buildStorePreferenceProfile({ viewerKey, signals }),
  );

  return NextResponse.json({
    analytics: summarizeStorePreferenceAnalytics(profiles),
    profiles: profiles.slice(0, 50),
    source: "editorial_runtime_events",
  });
}
