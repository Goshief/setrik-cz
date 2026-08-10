import { NextResponse } from "next/server";
import { requireAdminApi } from "@/lib/admin-guard";
import type { OfferRow } from "@/lib/offerDisplay";
import {
  detectInvariantRejectDrift,
  evaluateOfferInvariants,
  routeInvariantReject,
} from "@/lib/absurdInferenceGuardrails";

export async function GET(request: Request) {
  const guard = await requireAdminApi("/api/admin/invariant-rejects", request);
  if (!guard.ok) return guard.response;

  const url = new URL(request.url);
  const limit = Math.min(Math.max(Number(url.searchParams.get("limit") ?? 300), 1), 500);
  const storeId = url.searchParams.get("store_id");

  let query = guard.supabase
    .from("offers_visible")
    .select("*")
    .order("id", { ascending: false })
    .limit(limit);
  if (storeId) query = query.eq("store_id", storeId);

  const { data, error } = await query;
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  const decisions = ((data ?? []) as unknown as OfferRow[]).map((offer) =>
    evaluateOfferInvariants(offer, {
      feature: offer.editorial_sponsored ? "sponsored" : "pricing",
    }),
  );
  const rejectQueue = decisions
    .map(routeInvariantReject)
    .filter((item): item is NonNullable<typeof item> => item != null)
    .slice(0, 100);

  return NextResponse.json({
    source: "absurd_inference_guardrails",
    totalChecked: decisions.length,
    rejectQueue,
    drift: detectInvariantRejectDrift(decisions),
    rejectedCount: rejectQueue.length,
    downstreamPolicy: "rejected_inference_pruned_before_ui_ranking_planner_watchlist_export",
  });
}
