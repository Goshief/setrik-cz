import { NextResponse } from "next/server";
import { requireAdminApi } from "@/lib/admin-guard";

export async function GET(request: Request) {
  const guard = await requireAdminApi("/api/admin/cart-snapshots", request);
  if (!guard.ok) return guard.response;

  const url = new URL(request.url);
  const snapshotId = url.searchParams.get("snapshot_id");
  const limit = Math.min(Math.max(Number(url.searchParams.get("limit") ?? 100), 1), 300);

  let eventQuery = guard.supabase
    .from("cart_snapshot_events")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(limit);
  if (snapshotId) eventQuery = eventQuery.eq("snapshot_id", snapshotId);

  const [snapshots, events, exports] = await Promise.all([
    guard.supabase.from("cart_snapshots").select("*").order("updated_at", { ascending: false }).limit(limit),
    eventQuery,
    guard.supabase.from("cart_export_builds").select("*").order("created_at", { ascending: false }).limit(limit),
  ]);

  if (snapshots.error) return NextResponse.json({ error: snapshots.error.message }, { status: 500 });
  if (events.error) return NextResponse.json({ error: events.error.message }, { status: 500 });
  if (exports.error) return NextResponse.json({ error: exports.error.message }, { status: 500 });

  return NextResponse.json({
    source: "canonical_cart_snapshot_admin",
    snapshots: snapshots.data ?? [],
    events: events.data ?? [],
    exports: exports.data ?? [],
    supportTools: {
      timeline: "cart_snapshot_events ordered by revision",
      mergeConflictInspector: "cart_snapshots.merge_lineage and event details",
      stalePromoDiagnostics: "cart_snapshot_lines.status and stale_reasons",
      exportMismatchDebug: "cart_export_builds.snapshot_revision",
      provenanceViewer: "cart_snapshot_lines.provenance",
    },
  });
}
