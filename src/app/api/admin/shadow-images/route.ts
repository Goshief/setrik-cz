import { NextResponse } from "next/server";
import { requireAdminApi } from "@/lib/admin-guard";

type ShadowAction = "approve" | "reject" | "disable" | "manual_donor";

function jsonError(message: string, status = 400) {
  return NextResponse.json({ error: message }, { status });
}

function cleanString(value: unknown): string | null {
  if (typeof value !== "string" && typeof value !== "number") return null;
  const text = String(value).trim();
  return text ? text : null;
}

export async function GET(request: Request) {
  const guard = await requireAdminApi("/api/admin/shadow-images", request);
  if (!guard.ok) return guard.response;

  const url = new URL(request.url);
  const state = url.searchParams.get("state") ?? "using-shadow-image";
  const limit = Math.min(Math.max(Number(url.searchParams.get("limit") ?? 50), 1), 100);

  let query = guard.supabase
    .from("offers_raw")
    .select(
      [
        "id",
        "extracted_name",
        "normalized_name",
        "brand",
        "category",
        "subcategory",
        "approved_image_key",
        "display_image_source_type",
        "shadow_donor_product_id",
        "shadow_donor_asset_id",
        "shadow_match_rule",
        "shadow_match_confidence",
        "shadow_assigned_at",
        "shadow_assigned_by_version",
        "image_shadow_disabled",
        "image_shadow_review_status",
        "image_shadow_rejected_donor_ids",
      ].join(", "),
    )
    .order("shadow_assigned_at", { ascending: false, nullsFirst: false })
    .limit(limit);

  if (state === "using-shadow-image") {
    query = query.eq("display_image_source_type", "shadow");
  } else if (state === "no-primary-image") {
    query = query.is("approved_image_key", null);
  } else if (state === "candidate-for-real-photo-recovery") {
    query = query.is("approved_image_key", null).in("display_image_source_type", [
      "shadow",
      "placeholder",
      "none",
    ]);
  }

  const { data, error } = await query;
  if (error) return jsonError(error.message, 500);

  return NextResponse.json({
    items: data ?? [],
    state,
    count: data?.length ?? 0,
  });
}

export async function POST(request: Request) {
  const guard = await requireAdminApi("/api/admin/shadow-images", request);
  if (!guard.ok) return guard.response;

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return jsonError("Invalid JSON body");
  }

  const id = cleanString(body.id);
  const action = cleanString(body.action) as ShadowAction | null;
  if (!id) return jsonError("Missing id");
  if (!action || !["approve", "reject", "disable", "manual_donor"].includes(action)) {
    return jsonError("Invalid action");
  }

  const patch: Record<string, unknown> = {};

  if (action === "approve") {
    patch.image_admin_approved = true;
    patch.image_shadow_review_status = "admin_approved";
  }

  if (action === "disable") {
    patch.image_shadow_disabled = true;
    patch.display_image_source_type = "placeholder";
    patch.image_shadow_review_status = "admin_disabled";
  }

  if (action === "reject") {
    const donorId = cleanString(body.donorProductId);
    if (!donorId) return jsonError("Missing donorProductId");
    const { data: current, error: currentError } = await guard.supabase
      .from("offers_raw")
      .select("image_shadow_rejected_donor_ids")
      .eq("id", id)
      .maybeSingle();
    if (currentError) return jsonError(currentError.message, 500);
    const rejected = new Set<string>(
      Array.isArray(current?.image_shadow_rejected_donor_ids)
        ? current.image_shadow_rejected_donor_ids.map((value) => String(value))
        : [],
    );
    rejected.add(donorId);
    patch.image_shadow_rejected_donor_ids = [...rejected];
    patch.display_image_source_type = "placeholder";
    patch.image_shadow_review_status = "admin_rejected";
  }

  if (action === "manual_donor") {
    const donorProductId = cleanString(body.donorProductId);
    const donorAssetId = cleanString(body.donorAssetId);
    const confidence = Number(body.matchConfidence ?? 1);
    if (!donorProductId || !donorAssetId) return jsonError("Missing manual donor");
    patch.display_image_source_type = "shadow";
    patch.shadow_donor_product_id = donorProductId;
    patch.shadow_donor_asset_id = donorAssetId;
    patch.shadow_match_rule = "admin_manual";
    patch.shadow_match_confidence = Number.isFinite(confidence) ? confidence : 1;
    patch.shadow_assigned_at = new Date().toISOString();
    patch.shadow_assigned_by_version = "admin-manual";
    patch.image_admin_approved = true;
    patch.image_shadow_disabled = false;
    patch.image_shadow_review_status = "manual_donor";
  }

  const { data, error } = await guard.supabase
    .from("offers_raw")
    .update(patch)
    .eq("id", id)
    .select("id, display_image_source_type, shadow_donor_product_id, shadow_donor_asset_id, shadow_match_rule, shadow_match_confidence, image_shadow_disabled, image_shadow_review_status")
    .maybeSingle();

  if (error) return jsonError(error.message, 500);
  return NextResponse.json({ item: data, action });
}
