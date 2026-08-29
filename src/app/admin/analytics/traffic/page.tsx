import { requireAdminPage } from "@/lib/admin-guard";
import { resolveAnalyticsRange } from "@/lib/analytics/dateRange";
import { loadAnalyticsOverview } from "@/lib/admin/analytics/overview";
import { AnalyticsOverviewView } from "@/components/admin/analytics/AnalyticsViews";

export const metadata = { title: "Traffic | Administrace Šetřík" };

export default async function TrafficPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireAdminPage("/admin/analytics/traffic");
  const params = await searchParams;
  const first = (key: string) => {
    const value = params[key];
    return Array.isArray(value) ? value[0] : value;
  };
  const data = await loadAnalyticsOverview(resolveAnalyticsRange({
    preset: first("preset"),
    from: first("from"),
    to: first("to"),
  }));
  return <AnalyticsOverviewView data={data} />;
}
