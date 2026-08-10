import { NextResponse } from "next/server";
import { requireAdminApi } from "@/lib/admin-guard";
import {
  buildCtrSelfRankingModel,
  summarizeSelfRankingAnalytics,
  type SelfRankingEvent,
} from "@/lib/ctrSelfRanking";

export async function GET(request: Request) {
  const guard = await requireAdminApi("/api/admin/self-ranking", request);
  if (!guard.ok) return guard.response;

  const url = new URL(request.url);
  const days = Math.min(Math.max(Number(url.searchParams.get("days") ?? 30), 1), 90);
  const fromIso = new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString();
  const { data, error } = await guard.supabase
    .from("editorial_runtime_events")
    .select("entity_key, section_key, event_type, happened_at, payload")
    .gte("happened_at", fromIso)
    .limit(5000);

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  const events = ((data ?? []) as Array<{
    entity_key: string | null;
    section_key: string | null;
    event_type: string | null;
    happened_at: string | null;
    payload: Record<string, unknown> | null;
  }>)
    .map((row) => {
      const raw = String(row.payload?.runtime_event_type ?? row.event_type ?? "impression");
      const eventType = raw === "cta_click" || raw === "offer_clicked" ? "click" : raw;
      return {
        offerId: String(row.entity_key ?? row.payload?.offer_id ?? ""),
        eventType,
        happenedAt: row.happened_at ?? new Date().toISOString(),
        position: typeof row.payload?.position === "number" ? row.payload.position : null,
        shelfKey: row.section_key,
        category: typeof row.payload?.category === "string" ? row.payload.category : null,
        viewerKey: typeof row.payload?.viewer_key === "string" ? row.payload.viewer_key : null,
        sponsored: row.payload?.sponsored === true || row.payload?.badge_source === "runtime_sponsored",
        synthetic: row.payload?.synthetic === true,
        bot: row.payload?.bot === true,
        source: typeof row.payload?.source === "string" ? row.payload.source : null,
      } as SelfRankingEvent;
    })
    .filter((event) => event.offerId);
  const model = buildCtrSelfRankingModel({ events });
  return NextResponse.json({
    analytics: summarizeSelfRankingAnalytics(model),
    audit: model.audit,
    topScores: [...model.scores.values()].sort((a, b) => b.learnedScore - a.learnedScore).slice(0, 50),
  });
}

export async function POST(request: Request) {
  const guard = await requireAdminApi("/api/admin/self-ranking", request);
  if (!guard.ok) return guard.response;
  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "invalid_json" }, { status: 400 });
  }
  const action = String(body.action ?? "");
  if (!["freeze", "rollback", "exclude_campaign"].includes(action)) {
    return NextResponse.json({ error: "invalid_action" }, { status: 400 });
  }
  return NextResponse.json({
    ok: true,
    action,
    checkpoint: {
      modelVersion: body.modelVersion ?? "bod55-ctr-self-ranking-v1",
      createdAt: new Date().toISOString(),
      note: "admin_control_checkpoint",
    },
  });
}
