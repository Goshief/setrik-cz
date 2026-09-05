import { NextResponse } from "next/server";
import { requireAdminApi } from "@/lib/admin-guard";
import { loadLeafletHealth } from "@/lib/leafletHealth";

export async function GET(request: Request) {
  const guard = await requireAdminApi("/api/admin/letaky", request);
  if (!guard.ok) return guard.response;
  try {
    const report = await loadLeafletHealth();
    return NextResponse.json(
      { ok: true, report, correlationId: guard.correlationId },
      { headers: { "Cache-Control": "private, no-store", "X-Correlation-Id": guard.correlationId } },
    );
  } catch (error) {
    console.error("[admin:letaky] diagnostics failed", error);
    return NextResponse.json(
      { ok: false, error: "leaflet_diagnostics_unavailable", correlationId: guard.correlationId },
      { status: 503, headers: { "Cache-Control": "private, no-store", "X-Correlation-Id": guard.correlationId } },
    );
  }
}
