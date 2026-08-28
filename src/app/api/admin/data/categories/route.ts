import { requireAdminApi } from "@/lib/admin-guard";
import { adminFail, adminOk } from "@/lib/admin/apiResponse";
import { listAdminCategories, parseListRequest } from "@/lib/admin/dataQueries";
import { ADMIN_PERMISSIONS, assertServerPermission } from "@/lib/admin/permissions";

export async function GET(request: Request) {
  const guard = await requireAdminApi("/api/admin/data/categories", request);
  if (!guard.ok) return guard.response;
  assertServerPermission(guard.user, ADMIN_PERMISSIONS.dataRead);

  try {
    const data = await listAdminCategories(parseListRequest(new URL(request.url), "category"));
    return adminOk(data, { correlationId: guard.correlationId });
  } catch {
    return adminFail("INTERNAL_ERROR", "Kategorie se nepodařilo načíst.", {
      correlationId: guard.correlationId,
    });
  }
}
