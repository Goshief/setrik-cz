import { requireAdminApi } from "@/lib/admin-guard";
import { adminFail } from "@/lib/admin/apiResponse";
import { assertServerPermission, ADMIN_PERMISSIONS } from "@/lib/admin/permissions";
import { parsePresetParam, resolveAnalyticsRange } from "@/lib/analytics/dateRange";
import { exportEventExplorerCsv } from "@/lib/admin/analytics/eventsExplorer";

export async function GET(request: Request) {
  const guard = await requireAdminApi("/api/admin/analytics/events/export", request);
  if (!guard.ok) return guard.response;
  assertServerPermission(guard.user, ADMIN_PERMISSIONS.analyticsRead);
  try {
    const url = new URL(request.url);
    const range = resolveAnalyticsRange({
      preset: parsePresetParam(url.searchParams.get("preset")),
      from: url.searchParams.get("from"),
      to: url.searchParams.get("to"),
    });
    const exported = await exportEventExplorerCsv(range, {
      eventName: url.searchParams.get("event") ?? "",
      pathname: url.searchParams.get("pathname") ?? "",
      sessionId: url.searchParams.get("session") ?? "",
      authState: (url.searchParams.get("auth") as "anonymous" | "authenticated" | "") ?? "",
      storeId: url.searchParams.get("store") ?? "",
      category: url.searchParams.get("category") ?? "",
      offerId: url.searchParams.get("offer") ?? "",
      searchQuery: url.searchParams.get("q") ?? "",
      page: 1,
      pageSize: 50,
    });
    if (exported.status === "not_configured") {
      return adminFail("NOT_CONFIGURED", "Analytics tables are not configured.", {
        correlationId: guard.correlationId,
      });
    }
    if (exported.status === "error") {
      return adminFail("INTERNAL_ERROR", exported.error ?? "Export failed.", {
        correlationId: guard.correlationId,
      });
    }
    return new Response(exported.csv, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": "attachment; filename=setrik-analytics-events.csv",
        "Cache-Control": "private, no-store",
        "X-Correlation-Id": guard.correlationId,
      },
    });
  } catch {
    return adminFail("INTERNAL_ERROR", "CSV export se nepodařil.", {
      correlationId: guard.correlationId,
    });
  }
}
