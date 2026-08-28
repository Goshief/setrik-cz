import { requireAdminApi } from "@/lib/admin-guard";
import { adminFail, adminOk } from "@/lib/admin/apiResponse";
import { assertServerPermission, ADMIN_PERMISSIONS } from "@/lib/admin/permissions";
import { parsePresetParam, resolveAnalyticsRange } from "@/lib/analytics/dateRange";
import { loadFunnelReport } from "@/lib/admin/analytics/funnels";

export async function GET(request: Request) {
  const guard = await requireAdminApi("/api/admin/analytics/funnels", request);
  if (!guard.ok) return guard.response;
  assertServerPermission(guard.user, ADMIN_PERMISSIONS.analyticsRead);
  try {
    const url = new URL(request.url);
    const range = resolveAnalyticsRange({
      preset: parsePresetParam(url.searchParams.get("preset")),
      from: url.searchParams.get("from"),
      to: url.searchParams.get("to"),
    });
    const data = await loadFunnelReport(range, url.searchParams.get("funnel"), {
      storeId: url.searchParams.get("store") ?? "",
      device: url.searchParams.get("device") ?? "",
      source: url.searchParams.get("source") ?? "",
      medium: url.searchParams.get("medium") ?? "",
      visitorType: (url.searchParams.get("visitor") as "new" | "returning" | "") ?? "",
    });
    return adminOk(data, { correlationId: guard.correlationId });
  } catch {
    return adminFail("INTERNAL_ERROR", "Funnel report se nepodařilo načíst.", {
      correlationId: guard.correlationId,
    });
  }
}
