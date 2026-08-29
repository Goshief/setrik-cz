import { requireAdminApi } from "@/lib/admin-guard";
import { adminFail, adminOk } from "@/lib/admin/apiResponse";
import { listAdminUsers, parseListRequest } from "@/lib/admin/dataQueries";
import { ADMIN_PERMISSIONS, assertServerPermission } from "@/lib/admin/permissions";

export async function GET(request: Request) {
  const guard = await requireAdminApi("/api/admin/admin-users", request);
  if (!guard.ok) return guard.response;
  assertServerPermission(guard.user, ADMIN_PERMISSIONS.usersRead);

  try {
    const data = await listAdminUsers(parseListRequest(new URL(request.url), "created_at"));
    return adminOk(data, { correlationId: guard.correlationId });
  } catch {
    return adminFail("INTERNAL_ERROR", "Admin uživatele se nepodařilo načíst.", {
      correlationId: guard.correlationId,
    });
  }
}
