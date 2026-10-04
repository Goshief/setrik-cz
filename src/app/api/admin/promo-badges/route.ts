import { NextResponse } from "next/server";
import { requireAdminApi } from "@/lib/admin-guard";
import { recordAdminChange } from "@/lib/adminChangeLog";
import { parseDisabledBadgeTypes } from "@/lib/adminCommand";
import { getSupabaseAdmin } from "@/lib/supabaseAdmin";

type PolicyBody = {
  action?: "set_global" | "set_disabled_types" | "set_offer_disabled";
  aiEnabled?: boolean;
  disabledBadgeTypes?: string[];
  offerId?: string;
  offerDisabled?: boolean;
  note?: string;
};

function normalizeTypes(value: unknown): string[] {
  return parseDisabledBadgeTypes(value);
}

export async function GET(request: Request) {
  const guard = await requireAdminApi("/api/admin/promo-badges", request);
  if (!guard.ok) return guard.response;

  const supabase = getSupabaseAdmin();
  const policy = await supabase
    .from("ai_promo_badge_policy")
    .select("id, ai_enabled, disabled_badge_types, updated_at, note")
    .eq("id", 1)
    .maybeSingle();
  if (policy.error) {
    return NextResponse.json({ ok: false, error: policy.error.message }, { status: 500 });
  }

  return NextResponse.json({
    ok: true,
    policy: policy.data ?? {
      id: 1,
      ai_enabled: true,
      disabled_badge_types: [],
      updated_at: null,
      note: null,
    },
  });
}

export async function PATCH(request: Request) {
  const guard = await requireAdminApi("/api/admin/promo-badges", request);
  if (!guard.ok) return guard.response;

  let body: PolicyBody;
  try {
    body = (await request.json()) as PolicyBody;
  } catch {
    return NextResponse.json({ ok: false, error: "invalid_json" }, { status: 400 });
  }

  const action = body.action;
  if (!action) {
    return NextResponse.json({ ok: false, error: "missing_action" }, { status: 400 });
  }

  const supabase = getSupabaseAdmin();

  if (action === "set_global" || action === "set_disabled_types") {
    const patch: Record<string, unknown> = {
      updated_at: new Date().toISOString(),
      updated_by: guard.user.id,
      note: body.note ?? null,
    };
    if (action === "set_global") {
      patch.ai_enabled = Boolean(body.aiEnabled);
    }
    if (action === "set_disabled_types") {
      patch.disabled_badge_types = normalizeTypes(body.disabledBadgeTypes);
    }
    const { error } = await supabase
      .from("ai_promo_badge_policy")
      .upsert({ id: 1, ...patch }, { onConflict: "id" });
    if (error) {
      return NextResponse.json({ ok: false, error: error.message }, { status: 500 });
    }
    await recordAdminChange(supabase, {
      actorEmail: guard.user.email ?? null,
      entityType: "promo",
      entityId: "policy",
      action,
      beforeValue: null,
      afterValue: patch,
    });
  }

  if (action === "set_offer_disabled") {
    const offerId = String(body.offerId ?? "").trim();
    if (!offerId) {
      return NextResponse.json({ ok: false, error: "missing_offer_id" }, { status: 400 });
    }
    const { error } = await supabase
      .from("product_editorial_overrides")
      .upsert(
        {
          entity_key: `offer:${offerId}`,
          entity_key_type: "offer_id",
          admin_override_payload: {
            badge_disabled: Boolean(body.offerDisabled),
          },
          updated_at: new Date().toISOString(),
          updated_by: guard.user.id,
          admin_lock_ai: true,
        },
        { onConflict: "entity_key" },
      );
    if (error) {
      return NextResponse.json({ ok: false, error: error.message }, { status: 500 });
    }
    await recordAdminChange(supabase, {
      actorEmail: guard.user.email ?? null,
      entityType: "promo",
      entityId: offerId,
      action,
      beforeValue: null,
      afterValue: { offerDisabled: Boolean(body.offerDisabled) },
    });
  }

  return NextResponse.json({ ok: true });
}

