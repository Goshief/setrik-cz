import { NextResponse } from "next/server";
import { requireAdminApi } from "@/lib/admin-guard";
import { getSupabaseAdmin } from "@/lib/supabaseAdmin";

type PromoBadgeEventRow = {
  event_type: "badge_generated" | "badge_rendered" | "offer_clicked";
  badge_type: string | null;
  happened_at: string;
  payload: Record<string, unknown> | null;
};

type GroupStat = {
  rendered: number;
  clicked: number;
};

function toCtr(rendered: number, clicked: number): number {
  if (rendered <= 0) return 0;
  return clicked / rendered;
}

export async function GET(request: Request) {
  const guard = await requireAdminApi("/api/admin/promo-badges/ctr-report", request);
  if (!guard.ok) return guard.response;

  const url = new URL(request.url);
  const days = Number(url.searchParams.get("days") ?? 7);
  const safeDays = Number.isFinite(days) ? Math.max(1, Math.min(60, Math.floor(days))) : 7;
  const fromIso = new Date(Date.now() - safeDays * 24 * 60 * 60 * 1000).toISOString();

  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase
    .from("promo_badge_events")
    .select("event_type, badge_type, happened_at, payload")
    .gte("happened_at", fromIso)
    .in("event_type", ["badge_rendered", "offer_clicked"]);

  if (error) {
    return NextResponse.json({ ok: false, error: error.message }, { status: 500 });
  }

  const rows = (data ?? []) as PromoBadgeEventRow[];
  const withBadge: GroupStat = { rendered: 0, clicked: 0 };
  const withoutBadge: GroupStat = { rendered: 0, clicked: 0 };
  const byType = new Map<string, GroupStat>();

  for (const row of rows) {
    const hasBadge =
      typeof row.badge_type === "string" &&
      row.badge_type.trim() !== "" &&
      row.badge_type.trim().toLowerCase() !== "null";
    const target = hasBadge ? withBadge : withoutBadge;
    if (row.event_type === "badge_rendered") target.rendered += 1;
    if (row.event_type === "offer_clicked") target.clicked += 1;

    const typeKey = hasBadge ? row.badge_type!.trim().toLowerCase() : "no_badge";
    if (!byType.has(typeKey)) byType.set(typeKey, { rendered: 0, clicked: 0 });
    const typeStat = byType.get(typeKey)!;
    if (row.event_type === "badge_rendered") typeStat.rendered += 1;
    if (row.event_type === "offer_clicked") typeStat.clicked += 1;
  }

  const byTypeReport = [...byType.entries()]
    .map(([badgeType, stat]) => ({
      badgeType,
      rendered: stat.rendered,
      clicked: stat.clicked,
      ctr: toCtr(stat.rendered, stat.clicked),
    }))
    .sort((a, b) => b.ctr - a.ctr);

  return NextResponse.json({
    ok: true,
    window: { days: safeDays, fromIso },
    badgeVsNoBadge: {
      withBadge: {
        rendered: withBadge.rendered,
        clicked: withBadge.clicked,
        ctr: toCtr(withBadge.rendered, withBadge.clicked),
      },
      withoutBadge: {
        rendered: withoutBadge.rendered,
        clicked: withoutBadge.clicked,
        ctr: toCtr(withoutBadge.rendered, withoutBadge.clicked),
      },
    },
    byBadgeType: byTypeReport,
  });
}

