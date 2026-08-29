import { requireAdminApi } from "@/lib/admin-guard";
import { adminFail, adminOk } from "@/lib/admin/apiResponse";
import { assertServerPermission, ADMIN_PERMISSIONS } from "@/lib/admin/permissions";
import { parsePresetParam, resolveAnalyticsRange } from "@/lib/analytics/dateRange";
import { loadEventExplorer } from "@/lib/admin/analytics/eventsExplorer";

export async function GET(request: Request) {
  const guard = await requireAdminApi("/api/admin/analytics/events", request);
  if (!guard.ok) return guard.response;
  assertServerPermission(guard.user, ADMIN_PERMISSIONS.analyticsRead);
  try {
    const url = new URL(request.url);
    const range = resolveAnalyticsRange({
      preset: parsePresetParam(url.searchParams.get("preset")),
      from: url.searchParams.get("from"),
      to: url.searchParams.get("to"),
    });
    const page = Number(url.searchParams.get("page") ?? "1");
    const pageSize = Number(url.searchParams.get("pageSize") ?? "25");
    const data = await loadEventExplorer(range, {
      eventName: url.searchParams.get("event") ?? "",
      pathname: url.searchParams.get("pathname") ?? "",
      sessionId: url.searchParams.get("session") ?? "",
      authState: (url.searchParams.get("auth") as "anonymous" | "authenticated" | "") ?? "",
      storeId: url.searchParams.get("store") ?? "",
      category: url.searchParams.get("category") ?? "",
      offerId: url.searchParams.get("offer") ?? "",
      searchQuery: url.searchParams.get("q") ?? "",
      page: Number.isFinite(page) ? page : 1,
      pageSize: Number.isFinite(pageSize) ? pageSize : 25,
    });
    return adminOk(data, { correlationId: guard.correlationId });
  } catch {
    return adminFail("INTERNAL_ERROR", "Event explorer se nepodařilo načíst.", {
      correlationId: guard.correlationId,
    });
  }
}
