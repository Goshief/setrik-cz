import { requireAdminPage } from "@/lib/admin-guard";
import { resolveAnalyticsRange } from "@/lib/analytics/dateRange";
import { loadJourneys } from "@/lib/admin/analytics/journeys";
import { JourneysView } from "@/components/admin/analytics/AnalyticsViews";

export const metadata = { title: "Journeys | Administrace Šetřík" };

export default async function JourneysPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireAdminPage("/admin/analytics/journeys");
  const raw = await searchParams;
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(raw)) {
    const first = Array.isArray(value) ? value[0] : value;
    if (first) query.set(key, first);
  }
  const range = resolveAnalyticsRange({
    preset: query.get("preset"),
    from: query.get("from"),
    to: query.get("to"),
  });
  const page = Number(query.get("page") ?? "1");
  const data = await loadJourneys(range, {
    sessionId: query.get("session") ?? "",
    authState: (query.get("auth") as "anonymous" | "authenticated" | "") ?? "",
    eventName: query.get("event") ?? "",
    outcome: (query.get("outcome") as "searched" | "offerClicked" | "addedToList" | "planCreated" | "registered" | "") ?? "",
    page: Number.isFinite(page) ? page : 1,
    pageSize: 15,
  });
  return <JourneysView data={data} query={query} />;
}
