import { NextResponse } from "next/server";
import { requireAdminApi } from "@/lib/admin-guard";
import { completeBasketRecommendations, inferBasketCompletionSignal } from "@/lib/basketCompletion";
import type { OfferRow } from "@/lib/offerDisplay";

function jsonError(message: string, status = 400) {
  return NextResponse.json({ error: message }, { status });
}

function asRows(data: unknown): OfferRow[] {
  return Array.isArray(data) ? (data as OfferRow[]) : [];
}

function itemsFromUrl(request: Request): string[] {
  const url = new URL(request.url);
  return url.searchParams.getAll("item").map((item) => item.trim()).filter(Boolean);
}

export async function GET(request: Request) {
  const guard = await requireAdminApi("/api/admin/basket-completion", request);
  if (!guard.ok) return guard.response;

  const items = itemsFromUrl(request);
  const limit = Math.min(Math.max(Number(new URL(request.url).searchParams.get("limit") ?? 8), 1), 24);
  if (items.length === 0) return jsonError("Missing item query params");

  const signal = inferBasketCompletionSignal(items);
  const { data, error } = await guard.supabase
    .from("offers_raw")
    .select("*")
    .order("valid_from", { ascending: false })
    .limit(400);

  if (error) return jsonError(error.message, 500);

  const recommendations = completeBasketRecommendations(items, asRows(data), { limit });
  return NextResponse.json({
    input: items,
    contexts: signal.contexts,
    targets: signal.targets.map((target) => ({
      key: target.key,
      label: target.label,
      ruleId: target.ruleId,
      reason: target.reason,
    })),
    recommendations,
    count: recommendations.length,
  });
}

export async function POST(request: Request) {
  const guard = await requireAdminApi("/api/admin/basket-completion", request);
  if (!guard.ok) return guard.response;

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return jsonError("Invalid JSON body");
  }

  const id = typeof body.id === "string" || typeof body.id === "number" ? String(body.id).trim() : "";
  const action = typeof body.action === "string" ? body.action.trim() : "";
  if (!id) return jsonError("Missing id");
  if (!["approve", "reject", "set_context"].includes(action)) return jsonError("Invalid action");

  const patch: Record<string, unknown> = {};
  if (action === "approve") {
    patch.basket_completion_admin_status = "approved";
  }
  if (action === "reject") {
    patch.basket_completion_admin_status = "rejected";
  }
  if (action === "set_context") {
    const context = typeof body.context === "string" ? body.context.trim() : "";
    if (!context) return jsonError("Missing context");
    patch.basket_completion_admin_context = context;
    patch.basket_completion_admin_status = "context_override";
  }
  patch.basket_completion_updated_at = new Date().toISOString();
  patch.basket_completion_updated_by = guard.user.email ?? guard.user.id;

  const { data, error } = await guard.supabase
    .from("offers_raw")
    .update(patch)
    .eq("id", id)
    .select("id, basket_completion_admin_status, basket_completion_admin_context, basket_completion_updated_at, basket_completion_updated_by")
    .maybeSingle();

  if (error) return jsonError(error.message, 500);
  return NextResponse.json({ item: data, action });
}

