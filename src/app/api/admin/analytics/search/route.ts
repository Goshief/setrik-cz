import { requireAdminApi } from "@/lib/admin-guard";
import { adminFail, adminOk } from "@/lib/admin/apiResponse";
import { assertServerPermission, ADMIN_PERMISSIONS } from "@/lib/admin/permissions";
import { parsePresetParam, resolveAnalyticsRange } from "@/lib/analytics/dateRange";
import { loadSearchIntelligence } from "@/lib/admin/analytics/searchIntelligence";

export async function GET(request: Request) {
  const guard = await requireAdminApi("/api/admin/analytics/search", request);
  if (!guard.ok) return guard.response;
  assertServerPermission(guard.user, ADMIN_PERMISSIONS.analyticsRead);
  try {
    const url = new URL(request.url);
    const range = resolveAnalyticsRange({
      preset: parsePresetParam(url.searchParams.get("preset")),
      from: url.searchParams.get("from"),
      to: url.searchParams.get("to"),
    });
    const data = await loadSearchIntelligence(range, url.searchParams.get("query"));
    return adminOk(data, { correlationId: guard.correlationId });
  } catch {
    return adminFail("INTERNAL_ERROR", "Search intelligence se nepodařilo načíst.", {
      correlationId: guard.correlationId,
    });
  }
}
