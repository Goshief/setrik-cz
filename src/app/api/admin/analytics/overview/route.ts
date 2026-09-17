import { NextResponse } from "next/server";
import { requireAdminApi } from "@/lib/admin-guard";
import { getSupabaseAdmin } from "@/lib/supabaseAdmin";
import { analyticsRelationMissing } from "@/lib/analytics/ingest";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const NO_STORE = {
  "Cache-Control": "private, no-store, no-cache, must-revalidate",
};

type EventCountRow = {
  event_name: string;
  event_count: number | string;
  session_count: number | string;
  visitor_count: number | string;
};

type SessionCountRow = {
  session_count: number | string;
  new_visitor_count: number | string;
  returning_visitor_count: number | string;
};

type PathRow = {
  pathname: string;
  page_views: number | string;
  session_count: number | string;
};

function asCount(value: number | string | null | undefined): number {
  const n = typeof value === "number" ? value : Number(value ?? 0);
  return Number.isFinite(n) ? n : 0;
}

export async function GET(request: Request) {
  const guard = await requireAdminApi("/api/admin/analytics/overview", request);
  if (!guard.ok) return guard.response;

  const url = new URL(request.url);
  const days = Math.min(Math.max(Number(url.searchParams.get("days") ?? 30), 1), 90);
  const to = new Date();
  const from = new Date(to.getTime() - days * 24 * 60 * 60 * 1000);
  const p_from = from.toISOString();
  const p_to = to.toISOString();

  try {
    const admin = getSupabaseAdmin();
    const [events, sessions, paths] = await Promise.all([
      admin.rpc("analytics_event_counts", { p_from, p_to }),
      admin.rpc("analytics_session_counts", { p_from, p_to }),
      admin.rpc("analytics_top_paths", { p_from, p_to, p_limit: 10 }),
    ]);

    if (
      analyticsRelationMissing(events.error) ||
      analyticsRelationMissing(sessions.error) ||
      analyticsRelationMissing(paths.error)
    ) {
      return NextResponse.json(
        {
          ok: true,
          data: {
            configured: false,
            days,
            pageViews: 0,
            sessions: 0,
            visitors: 0,
            returningVisitors: 0,
            events: [],
            topPaths: [],
          },
        },
        { status: 200, headers: NO_STORE },
      );
    }

    if (events.error || sessions.error || paths.error) {
      return NextResponse.json(
        { ok: false, error: { code: "QUERY_FAILED", message: "Analytics query failed." } },
        { status: 503, headers: NO_STORE },
      );
    }

    const eventRows = (events.data ?? []) as EventCountRow[];
    const sessionRow = ((sessions.data ?? []) as SessionCountRow[])[0] ?? null;
    const pathRows = (paths.data ?? []) as PathRow[];
    const pageViewRow = eventRows.find((row) => row.event_name === "page_view");

    return NextResponse.json(
      {
        ok: true,
        data: {
          configured: true,
          days,
          pageViews: asCount(pageViewRow?.event_count),
          sessions: asCount(sessionRow?.session_count ?? pageViewRow?.session_count),
          visitors: asCount(pageViewRow?.visitor_count),
          returningVisitors: asCount(sessionRow?.returning_visitor_count),
          events: eventRows.map((row) => ({
            eventName: row.event_name,
            count: asCount(row.event_count),
            sessions: asCount(row.session_count),
            visitors: asCount(row.visitor_count),
          })),
          topPaths: pathRows.map((row) => ({
            pathname: row.pathname || "/",
            pageViews: asCount(row.page_views),
            sessions: asCount(row.session_count),
          })),
        },
      },
      { status: 200, headers: NO_STORE },
    );
  } catch {
    return NextResponse.json(
      {
        ok: true,
        data: {
          configured: false,
          days,
          pageViews: 0,
          sessions: 0,
          visitors: 0,
          returningVisitors: 0,
          events: [],
          topPaths: [],
        },
      },
      { status: 200, headers: NO_STORE },
    );
  }
}
