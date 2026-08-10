import { NextResponse } from "next/server";
import { requireAdminApi } from "@/lib/admin-guard";
import { resolvePromotionExpiry } from "@/lib/promotionExpiry";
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
  const guard = await requireAdminApi("/api/admin/expiry-urgency", request);
  if (!guard.ok) return guard.response;

  const url = new URL(request.url);
  const state = url.searchParams.get("state") ?? "";
  const limit = Math.min(Math.max(Number(url.searchParams.get("limit") ?? 50), 1), 100);

  const { data, error } = await guard.supabase
    .from("offers_raw")
    .select(
      [
        "id",
        "extracted_name",
        "normalized_name",
        "store_id",
        "valid_from",
        "valid_to",
        "urgency_override_reason",
        "urgency_updated_at",
        "urgency_updated_by",
      ].join(", "),
    )
    .order("valid_to", { ascending: true, nullsFirst: false })
    .limit(limit);

  if (error) return jsonError(error.message, 500);

  const items = ((data ?? []) as unknown as OfferRow[])
    .map((row) => ({ ...row, urgency: resolvePromotionExpiry(row) }))
    .filter((row) => !state || row.urgency.state === state);

  return NextResponse.json({
    items,
    state: state || "all",
    count: items.length,
  });
}

export async function POST(request: Request) {
  const guard = await requireAdminApi("/api/admin/expiry-urgency", request);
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
  if (!action || !["set_override", "disable", "enable", "clear_override"].includes(action)) {
    return jsonError("Invalid action");
  }

  const patch: Record<string, unknown> = {
    urgency_updated_at: new Date().toISOString(),
    urgency_updated_by: guard.user.email ?? guard.user.id,
  };

  if (action === "set_override") {
    const validTo = cleanString(body.validTo);
    if (!validTo || !/^\d{4}-\d{2}-\d{2}$/.test(validTo)) {
      return jsonError("Invalid validTo");
    }
    patch.valid_to = validTo;
    patch.urgency_override_reason = cleanString(body.reason) ?? "admin_expiry_override";
  }

  if (action === "disable") {
    patch.price_public_blocked = true;
    patch.urgency_override_reason = cleanString(body.reason) ?? "admin_disabled";
  }

  if (action === "enable") {
    patch.price_public_blocked = false;
    patch.urgency_override_reason = cleanString(body.reason) ?? "admin_enabled";
  }

  if (action === "clear_override") {
    patch.urgency_override_reason = cleanString(body.reason) ?? "admin_clear_override";
  }

  const { data, error } = await guard.supabase
    .from("offers_raw")
    .update(patch)
    .eq("id", id)
    .select("id, valid_to, price_public_blocked, urgency_override_reason")
    .maybeSingle();

  if (error) return jsonError(error.message, 500);
  return NextResponse.json({
    item: data,
    urgency: data ? resolvePromotionExpiry(data as unknown as OfferRow) : null,
    action,
  });
}
