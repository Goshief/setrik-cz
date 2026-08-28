import { requireAdminPage } from "@/lib/admin-guard";
import { resolveAnalyticsRange } from "@/lib/analytics/dateRange";
import { loadFunnelReport } from "@/lib/admin/analytics/funnels";
import { FunnelView } from "@/components/admin/analytics/AnalyticsViews";

export const metadata = { title: "Funnels | Administrace Šetřík" };

export default async function FunnelsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireAdminPage("/admin/analytics/funnels");
  const raw = await searchParams;
  const first = (key: string) => {
    const value = raw[key];
    return Array.isArray(value) ? value[0] : value;
  };
  const range = resolveAnalyticsRange({
    preset: first("preset"),
    from: first("from"),
    to: first("to"),
  });
  const data = await loadFunnelReport(range, first("funnel") ?? null, {
    storeId: first("store") ?? "",
    device: first("device") ?? "",
    source: first("source") ?? "",
    medium: first("medium") ?? "",
    visitorType: (first("visitor") as "new" | "returning" | "") ?? "",
  });
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(raw)) {
    const selected = Array.isArray(value) ? value[0] : value;
    if (selected) query.set(key, selected);
  }
  return <FunnelView data={data} query={query} />;
}
