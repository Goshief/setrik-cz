import { NextResponse } from "next/server";
import { requireAdminApi } from "@/lib/admin-guard";
import { findCrossStoreAlternatives } from "@/lib/crossStoreAlternatives";
import type { OfferRow } from "@/lib/offerDisplay";

function jsonError(message: string, status = 400) {
  return NextResponse.json({ error: message }, { status });
}

function cleanString(value: unknown): string | null {
  if (typeof value !== "string" && typeof value !== "number") return null;
  const text = String(value).trim();
  return text ? text : null;
}

function asRows(data: unknown): OfferRow[] {
  return Array.isArray(data) ? (data as OfferRow[]) : [];
}

export async function GET(request: Request) {
  const guard = await requireAdminApi("/api/admin/cross-store-matches", request);
  if (!guard.ok) return guard.response;

  const url = new URL(request.url);
  const id = cleanString(url.searchParams.get("id"));
  const clusterId = cleanString(url.searchParams.get("clusterId"));
  const familyKey = cleanString(url.searchParams.get("familyKey"));
  const limit = Math.min(Math.max(Number(url.searchParams.get("limit") ?? 80), 1), 150);
  const supabase = guard.supabase;

  let query = supabase
    .from("offers_raw")
    .select(
      [
        "id", "store_id", "extracted_name", "normalized_name", "brand",
        "brand_canonical", "category", "category_canonical", "subcategory",
        "subcategory_canonical", "product_family_key", "comparable_group_key",
        "unit_base", "unit_base_qty", "pack_unit", "pack_unit_qty",
        "multipack_total_base_qty", "price_total", "price_standard",
        "price_after_sale", "price_with_loyalty_card", "has_loyalty_card_price",
        "unit_price_value", "unit_price_unit", "valid_from", "valid_to",
        "review_status", "price_public_blocked", "cross_store_cluster_id",
        "cross_store_matching_confidence", "cross_store_alternative_rank_score",
        "cross_store_match_disabled", "cross_store_blocked_offer_ids",
        "cross_store_admin_note", "cross_store_updated_at", "cross_store_updated_by",
      ].join(", "),
    )
    .limit(limit);

  if (clusterId) query = query.eq("cross_store_cluster_id", clusterId);
  else if (familyKey) query = query.eq("product_family_key", familyKey);
  else if (id) {
    const { data: anchor, error: anchorError } = await supabase
      .from("offers_raw")
      .select("*")
      .eq("id", id)
      .maybeSingle();
    if (anchorError) return jsonError(anchorError.message, 500);
    if (!anchor) return jsonError("Offer not found", 404);

    const anchorRow = anchor as OfferRow;
    const seen = new Set<string>([id]);
    const candidates: OfferRow[] = [];
    async function append(column: string, value: string | null, queryLimit: number) {
      if (!value) return null;
      const { data, error } = await supabase
        .from("offers_raw")
        .select("*")
        .eq(column, value)
        .neq("id", id)
        .limit(queryLimit);
      if (error) return error.message;
      for (const row of asRows(data)) {
        const rowId = String(row.id);
        if (seen.has(rowId)) continue;
        seen.add(rowId);
        candidates.push(row);
      }
      return null;
    }
    const family = cleanString(anchorRow.product_family_key);
    const comparable = cleanString(anchorRow.comparable_group_key);
    const category = cleanString(anchorRow.category);
    const loadError =
      (await append("product_family_key", family, limit)) ??
      (await append("comparable_group_key", comparable, limit)) ??
      (await append("category", category, limit));
    if (loadError) return jsonError(loadError, 500);
    const alternatives = findCrossStoreAlternatives(anchorRow, candidates, { limit: 20 });
    return NextResponse.json({
      anchor: anchorRow,
      alternatives,
      count: alternatives.length,
      mode: "anchor_debug",
    });
  } else {
    query = query.not("product_family_key", "is", null).order("product_family_key", { ascending: true });
  }

  const { data, error } = await query;
  if (error) return jsonError(error.message, 500);

  return NextResponse.json({
    items: data ?? [],
    count: data?.length ?? 0,
    mode: clusterId ? "cluster" : familyKey ? "family" : "recent_clusters",
  });
}

export async function POST(request: Request) {
  const guard = await requireAdminApi("/api/admin/cross-store-matches", request);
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
  if (!action || !["disable_item", "enable_item", "block_pair", "set_cluster"].includes(action)) {
    return jsonError("Invalid action");
  }

  const patch: Record<string, unknown> = {
    cross_store_updated_at: new Date().toISOString(),
    cross_store_updated_by: guard.user.email ?? guard.user.id,
    cross_store_admin_note: cleanString(body.note),
  };

  if (action === "disable_item") {
    patch.cross_store_match_disabled = true;
  }

  if (action === "enable_item") {
    patch.cross_store_match_disabled = false;
  }

  if (action === "set_cluster") {
    const clusterId = cleanString(body.clusterId);
    if (!clusterId) return jsonError("Missing clusterId");
    patch.cross_store_cluster_id = clusterId;
  }

  if (action === "block_pair") {
    const blockedOfferId = cleanString(body.blockedOfferId);
    if (!blockedOfferId) return jsonError("Missing blockedOfferId");
    const { data: current, error: currentError } = await guard.supabase
      .from("offers_raw")
      .select("cross_store_blocked_offer_ids")
      .eq("id", id)
      .maybeSingle();
    if (currentError) return jsonError(currentError.message, 500);
    const blocked = new Set<string>(
      Array.isArray(current?.cross_store_blocked_offer_ids)
        ? current.cross_store_blocked_offer_ids.map((value) => String(value))
        : [],
    );
    blocked.add(blockedOfferId);
    patch.cross_store_blocked_offer_ids = [...blocked];
  }

  const { data, error } = await guard.supabase
    .from("offers_raw")
    .update(patch)
    .eq("id", id)
    .select("id, cross_store_cluster_id, cross_store_match_disabled, cross_store_blocked_offer_ids, cross_store_admin_note, cross_store_updated_at, cross_store_updated_by")
    .maybeSingle();

  if (error) return jsonError(error.message, 500);
  return NextResponse.json({ item: data, action });
}
