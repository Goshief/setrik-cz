import { requireAdminPage } from "@/lib/admin-guard";
import { resolveAnalyticsRange } from "@/lib/analytics/dateRange";
import { loadEventExplorer } from "@/lib/admin/analytics/eventsExplorer";
import { EventsView } from "@/components/admin/analytics/AnalyticsViews";

export const metadata = { title: "Events | Administrace Šetřík" };

export default async function EventsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireAdminPage("/admin/analytics/events");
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
  const data = await loadEventExplorer(range, {
    eventName: query.get("event") ?? "",
    pathname: query.get("pathname") ?? "",
    sessionId: query.get("session") ?? "",
    authState: (query.get("auth") as "anonymous" | "authenticated" | "") ?? "",
    storeId: query.get("store") ?? "",
    category: query.get("category") ?? "",
    offerId: query.get("offer") ?? "",
    searchQuery: query.get("q") ?? "",
    page: Number.isFinite(page) ? page : 1,
    pageSize: 25,
  });
  return <EventsView data={data} query={query} />;
}
