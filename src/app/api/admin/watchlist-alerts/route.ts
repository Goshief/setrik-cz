import { NextResponse } from "next/server";
import { requireAdminApi } from "@/lib/admin-guard";

export async function GET(request: Request) {
  const guard = await requireAdminApi("/api/admin/watchlist-alerts", request);
  if (!guard.ok) return guard.response;

  const url = new URL(request.url);
  const limit = Math.min(Math.max(Number(url.searchParams.get("limit") ?? 100), 1), 300);
  const userId = url.searchParams.get("user_id");

  let eventQuery = guard.supabase
    .from("watchlist_alert_events")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(limit);
  if (userId) eventQuery = eventQuery.eq("user_id", userId);

  const [items, events, deliveries, dedup, preferences] = await Promise.all([
    guard.supabase.from("watchlist_items").select("*").order("created_at", { ascending: false }).limit(limit),
    eventQuery,
    guard.supabase.from("watchlist_alert_deliveries").select("*").order("created_at", { ascending: false }).limit(limit),
    guard.supabase.from("watchlist_dedup_keys").select("*").order("created_at", { ascending: false }).limit(limit),
    guard.supabase.from("watchlist_user_preferences").select("*").limit(limit),
  ]);

  for (const result of [items, events, deliveries, dedup, preferences]) {
    if (result.error) return NextResponse.json({ error: result.error.message }, { status: 500 });
  }

  return NextResponse.json({
    source: "watchlist_alert_integrity_admin",
    items: items.data ?? [],
    events: events.data ?? [],
    deliveries: deliveries.data ?? [],
    dedupKeys: dedup.data ?? [],
    preferences: preferences.data ?? [],
    supportTools: {
      alertAuditTimeline: "watchlist_alert_events",
      falsePositiveExplorer: "events with invariant/confidence metadata",
      falseNegativeDiagnostics: "events and no-send decisions with false_negative_candidate",
      dedupInspector: "watchlist_dedup_keys",
      channelRoutingInspector: "watchlist_alert_deliveries",
      landingSnapshotDebug: "watchlist_alert_events.landing_context",
    },
  });
}
