import { requireAdminApi } from "@/lib/admin-guard";
import { adminFail, adminOk } from "@/lib/admin/apiResponse";
import { loadAdminDashboardMetrics } from "@/lib/admin/dashboardMetrics";
import { assertServerPermission, ADMIN_PERMISSIONS } from "@/lib/admin/permissions";

export async function GET(request: Request) {
  const guard = await requireAdminApi("/api/admin/dashboard-metrics", request);
  if (!guard.ok) return guard.response;
  assertServerPermission(guard.user, ADMIN_PERMISSIONS.dashboardRead);

  try {
    const data = await loadAdminDashboardMetrics();
    return adminOk(data, { correlationId: guard.correlationId });
  } catch {
    return adminFail("INTERNAL_ERROR", "Dashboard metrics se nepodařilo načíst.", {
      correlationId: guard.correlationId,
    });
  }
}
