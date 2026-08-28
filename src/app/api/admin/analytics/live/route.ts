import { requireAdminApi } from "@/lib/admin-guard";
import { adminFail, adminOk } from "@/lib/admin/apiResponse";
import { assertServerPermission, ADMIN_PERMISSIONS } from "@/lib/admin/permissions";
import { loadLiveAnalytics } from "@/lib/admin/analytics/live";

export async function GET(request: Request) {
  const guard = await requireAdminApi("/api/admin/analytics/live", request);
  if (!guard.ok) return guard.response;
  assertServerPermission(guard.user, ADMIN_PERMISSIONS.analyticsRead);
  try {
    const data = await loadLiveAnalytics();
    return adminOk(data, { correlationId: guard.correlationId });
  } catch {
    return adminFail("INTERNAL_ERROR", "Live analytics se nepodařilo načíst.", {
      correlationId: guard.correlationId,
    });
  }
}
