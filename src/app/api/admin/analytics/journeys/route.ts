import { requireAdminApi } from "@/lib/admin-guard";
import { adminFail, adminOk } from "@/lib/admin/apiResponse";
import { assertServerPermission, ADMIN_PERMISSIONS } from "@/lib/admin/permissions";
import { parsePresetParam, resolveAnalyticsRange } from "@/lib/analytics/dateRange";
import { loadJourneys } from "@/lib/admin/analytics/journeys";

export async function GET(request: Request) {
  const guard = await requireAdminApi("/api/admin/analytics/journeys", request);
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
    const data = await loadJourneys(range, {
      sessionId: url.searchParams.get("session") ?? "",
      authState: (url.searchParams.get("auth") as "anonymous" | "authenticated" | "") ?? "",
      eventName: url.searchParams.get("event") ?? "",
      outcome: (url.searchParams.get("outcome") as "searched" | "offerClicked" | "addedToList" | "planCreated" | "registered" | "") ?? "",
      page: Number.isFinite(page) ? page : 1,
      pageSize: 15,
    });
    return adminOk(data, { correlationId: guard.correlationId });
  } catch {
    return adminFail("INTERNAL_ERROR", "Journeys se nepodařilo načíst.", {
      correlationId: guard.correlationId,
    });
  }
}
