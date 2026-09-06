import { NextResponse } from "next/server";
import { formatSupabaseError } from "@/lib/formatSupabaseError";
import { isSupabaseConfigured } from "@/lib/supabaseClient";
import { fetchOffersForHome } from "@/lib/fetchOffersVisible";
import { runUserFacingOfferPipeline } from "@/domain/offers/userFacingPipeline";
import { getOfferPipelineMode } from "@/domain/offers/env";
import { todayUtcYmd } from "@/lib/fetchOffersUserFeed";
import { analyzeOfferRow, findDuplicateGroups } from "@/domain/offers/qaAnalysis";
import { requireAdminApi } from "@/lib/admin-guard";

/**
 * GET /api/health/metrics
 * Agregované metriky pipeline — admin only.
 */
export async function GET() {
  const guard = await requireAdminApi("/admin/qa");
  if (!guard.ok) {
    return guard.response;
  }

  if (process.env.SUPABASE_SHED_RECOVERY_READS !== "0") {
    return NextResponse.json({
      ok: true,
      recoveryMode: true,
      databaseQuerySkipped: true,
      message: "DB metrics are intentionally disabled during database recovery",
    });
  }

  const started = Date.now();

  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      { ok: false, message: "supabase not configured" },
      { status: 503 },
    );
  }

  try {
    const raw = await fetchOffersForHome(
      undefined,
      undefined,
      undefined,
      "date_desc",
      "",
      200,
      guard.supabase,
    );

    const mode = getOfferPipelineMode();
    const today = todayUtcYmd();
    const { offers: published, metrics } = runUserFacingOfferPipeline(
      raw,
      today,
      mode,
    );

    let flaggedRecords = 0;
    for (const o of raw) {
      const issues = analyzeOfferRow(o, today, mode);
      if (
        issues.some(
          (i) => i.severity === "critical" || i.severity === "warning",
        )
      ) {
        flaggedRecords += 1;
      }
    }

    const dupGroups = findDuplicateGroups(raw);
    let duplicateGroups = 0;
    for (const [, rows] of dupGroups) {
      if (rows.length > 1) duplicateGroups += 1;
    }

    return NextResponse.json({
      ok: true,
      ms: Date.now() - started,
      pipelineMode: mode,
      rawCount: raw.length,
      publishedCount: published.length,
      metrics,
      flaggedRecords,
      duplicateKeyGroups: duplicateGroups,
      expiredBlocked: metrics.blockedByReason.expired,
    });
  } catch (e) {
    return NextResponse.json(
      { ok: false, error: formatSupabaseError(e) },
      { status: 500 },
    );
  }
}
