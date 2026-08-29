import { requireAdminApi } from "@/lib/admin-guard";
import { adminFail, adminOk } from "@/lib/admin/apiResponse";
import { searchAdminCommand } from "@/lib/admin/commandSearch";

export async function GET(request: Request) {
  const guard = await requireAdminApi("/api/admin/command-search", request);
  if (!guard.ok) return guard.response;

  const url = new URL(request.url);
  const q = url.searchParams.get("q") ?? "";

  try {
    const hits = await searchAdminCommand(q);
    return adminOk({ hits }, { correlationId: guard.correlationId });
  } catch {
    return adminFail("INTERNAL_ERROR", "Hledání se nezdařilo.", {
      correlationId: guard.correlationId,
    });
  }
}
