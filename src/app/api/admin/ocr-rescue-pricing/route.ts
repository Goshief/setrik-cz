import { NextResponse } from "next/server";
import { requireAdminApi } from "@/lib/admin-guard";
import type { OfferRow } from "@/lib/offerDisplay";
import {
  applyOcrRescueOverlay,
  detectOcrRescueDrift,
  rescueOcrPricing,
  type OcrBlock,
  type ProductCardRegion,
  type RetailerOcrTemplate,
} from "@/lib/ocrRescuePricing";

function asObject(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : {};
}

export async function GET(request: Request) {
  const guard = await requireAdminApi("/api/admin/ocr-rescue-pricing", request);
  if (!guard.ok) return guard.response;

  const url = new URL(request.url);
  const limit = Math.min(Math.max(Number(url.searchParams.get("limit") ?? 100), 1), 300);
  const storeId = url.searchParams.get("store_id");

  let query = guard.supabase
    .from("ocr_rescue_decisions")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(limit);
  if (storeId) query = query.eq("retailer_id", storeId);
  const { data, error } = await query;
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  return NextResponse.json({
    source: "ocr_rescue_pricing_admin_debug",
    total: data?.length ?? 0,
    decisions: data ?? [],
    debtPolicy: "ocr_rescue_decisions_are_overlay_audit_not_import_debt_hiding",
    downstreamPolicy: "low_confidence_admin_queue_only_medium_soft_ui_high_ui_ranking_watchlist_planner",
  });
}

export async function POST(request: Request) {
  const guard = await requireAdminApi("/api/admin/ocr-rescue-pricing", request);
  if (!guard.ok) return guard.response;

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "invalid_json" }, { status: 400 });
  }

  const action = String(body.action ?? "");
  if (action === "rescue-preview") {
    const offer = asObject(body.offer) as OfferRow;
    if (!offer.id) return NextResponse.json({ error: "invalid_offer" }, { status: 400 });
    const decision = rescueOcrPricing({
      offer,
      blocks: Array.isArray(body.blocks) ? body.blocks as OcrBlock[] : [],
      regions: Array.isArray(body.regions) ? body.regions as ProductCardRegion[] : [],
      templates: Array.isArray(body.templates) ? body.templates as RetailerOcrTemplate[] : [],
      importConfidence: typeof body.importConfidence === "number" ? body.importConfidence : null,
      explicitRescueMode: body.explicitRescueMode === true,
    });
    return NextResponse.json({
      ok: true,
      decision,
      overlay: applyOcrRescueOverlay(offer, decision),
      adminDebug: decision.adminDebug,
    });
  }

  if (action === "drift") {
    return NextResponse.json({
      ok: true,
      drift: detectOcrRescueDrift(Array.isArray(body.decisions) ? body.decisions as ReturnType<typeof rescueOcrPricing>[] : []),
    });
  }

  if (action === "admin-correction") {
    return NextResponse.json({
      ok: true,
      correction: {
        decisionId: body.decisionId ?? null,
        correctedBy: guard.user.email ?? guard.user.id,
        correctedPricing: asObject(body.correctedPricing),
        rejectedBlockIds: Array.isArray(body.rejectedBlockIds) ? body.rejectedBlockIds.map(String) : [],
        replayStatus: "pending",
        truthLayerWrite: "not_performed_by_preview_route",
      },
    });
  }

  return NextResponse.json({ error: "invalid_ocr_rescue_action" }, { status: 400 });
}
