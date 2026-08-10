import { NextResponse } from "next/server";
import { requireAdminApi } from "@/lib/admin-guard";
import { detectPriceAnomaly } from "@/lib/priceAnomalyDetection";
import type { OfferRow } from "@/lib/offerDisplay";

function jsonError(message: string, status = 400) {
  return NextResponse.json({ error: message }, { status });
}

function cleanString(value: unknown): string | null {
  if (typeof value !== "string" && typeof value !== "number") return null;
  const text = String(value).trim();
  return text ? text : null;
}

export async function GET(request: Request) {
  const guard = await requireAdminApi("/api/admin/price-anomalies", request);
  if (!guard.ok) return guard.response;

  const url = new URL(request.url);
  const severity = url.searchParams.get("severity") ?? "";
  const limit = Math.min(Math.max(Number(url.searchParams.get("limit") ?? 80), 1), 150);

  const { data, error } = await guard.supabase
    .from("offers_raw")
    .select(
      [
        "id", "import_id", "store_id", "extracted_name", "normalized_name",
        "category", "subcategory", "price_total", "price_total_type",
        "price_standard", "price_after_sale", "price_with_loyalty_card",
        "has_loyalty_card_price", "unit_price_value", "unit_price_unit",
        "pack_unit_qty", "unit_base_qty", "price_public_blocked",
      ].join(", "),
    )
    .order("id", { ascending: false })
    .limit(limit);

  if (error) return jsonError(error.message, 500);

  const items = ((data ?? []) as unknown as OfferRow[])
    .map((row) => ({ ...row, anomaly: detectPriceAnomaly(row) }))
    .filter((row) => row.anomaly.flag)
    .filter((row) => !severity || row.anomaly.severity === severity);

  return NextResponse.json({ items, count: items.length, severity: severity || "all" });
}

export async function POST(request: Request) {
  const guard = await requireAdminApi("/api/admin/price-anomalies", request);
  if (!guard.ok) return guard.response;

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return jsonError("Invalid JSON body");
  }

  const id = cleanString(body.id);
  const action = cleanString(body.action);
  if (!id) return jsonError("Missing id");
  if (!action || !["approve_false_positive", "correct_price", "hold"].includes(action)) {
    return jsonError("Invalid action");
  }

  const reviewedAt = new Date().toISOString();
  const reviewer = guard.user.email ?? guard.user.id;
  const patch: Record<string, unknown> = {
    pipeline_note: `${action} by ${reviewer} at ${reviewedAt}`,
  };

  if (action === "approve_false_positive") {
    patch.price_public_blocked = false;
  }

  if (action === "correct_price") {
    const corrected = Number(body.priceTotal);
    if (!Number.isFinite(corrected) || corrected <= 0) return jsonError("Invalid priceTotal");
    patch.price_total = corrected;
    patch.price_public_blocked = false;
  }

  if (action === "hold") {
    patch.price_public_blocked = true;
  }

  const { data, error } = await guard.supabase
    .from("offers_raw")
    .update(patch)
    .eq("id", id)
    .select("id, price_total, price_public_blocked, pipeline_note")
    .maybeSingle();

  if (error) return jsonError(error.message, 500);
  return NextResponse.json({ item: data, action });
}
