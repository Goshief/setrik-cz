import { NextResponse } from "next/server";
import { loadLeafletHealth } from "@/lib/leafletHealth";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export async function GET() {
  try {
    const report = await loadLeafletHealth();
    return NextResponse.json(
      {
        ok: report.healthy,
        generatedAt: report.generatedAt,
        todayYmd: report.todayYmd,
        activeTotal: report.activeTotal,
        retailers: report.retailers.map(({ retailerId, activeCount, status }) => ({ retailerId, activeCount, status })),
      },
      {
        status: report.healthy ? 200 : 503,
        headers: { "Cache-Control": "no-store" },
      },
    );
  } catch (error) {
    console.error("[health:leaflets] failed", error);
    return NextResponse.json({ ok: false, reason: "unavailable" }, { status: 503, headers: { "Cache-Control": "no-store" } });
  }
}
