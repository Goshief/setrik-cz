import { NextResponse } from "next/server";
import { requireAdminApi } from "@/lib/admin-guard";
import type { OfferRow } from "@/lib/offerDisplay";
import { applyRuntimeSelfHealingBatch, summarizeSelfHealingDebt } from "@/lib/runtimeSelfHealing";

function jsonError(message: string, status = 400) {
  return NextResponse.json({ error: message }, { status });
}

export async function GET(request: Request) {
  const guard = await requireAdminApi("/api/admin/self-healing-debt", request);
  if (!guard.ok) return guard.response;

  const url = new URL(request.url);
  const limit = Math.min(Math.max(Number(url.searchParams.get("limit") ?? 200), 1), 500);
  const storeId = url.searchParams.get("store_id");

  let query = guard.supabase
    .from("offers_raw")
    .select(
      [
        "id", "import_id", "store_id", "extracted_name", "normalized_name",
        "product_family_key", "comparable_group_key", "brand", "brand_type",
        "brand_canonical", "category", "category_canonical", "subcategory",
        "subcategory_canonical", "promo_type", "price_total", "price_standard",
        "price_after_sale", "price_with_loyalty_card", "has_loyalty_card_price",
        "unit_price_value", "unit_price_unit", "unit_base", "unit_base_qty",
        "valid_from", "valid_to", "review_status", "review_reason",
      ].join(", "),
    )
    .order("id", { ascending: false })
    .limit(limit);

  if (storeId) query = query.eq("store_id", storeId);

  const { data, error } = await query;
  if (error) return jsonError(error.message, 500);

  const healed = applyRuntimeSelfHealingBatch((data ?? []) as unknown as OfferRow[]);
  const debt = summarizeSelfHealingDebt(healed);
  const lowConfidenceQueue = healed
    .filter((row) => row.runtime_self_healing.debt.adminQueueRequired)
    .slice(0, 100)
    .map((row) => ({
      id: row.id,
      import_id: row.import_id ?? null,
      store_id: row.store_id,
      title: row.extracted_name ?? row.normalized_name,
      healedFields: row.runtime_self_healing.fields,
    }));

  return NextResponse.json({
    summary: debt,
    lowConfidenceQueue,
    count: healed.length,
    source: "runtime_self_healing_overlay",
    truthLayerWrite: "none",
  });
}
