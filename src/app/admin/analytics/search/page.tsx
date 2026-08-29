import { requireAdminPage } from "@/lib/admin-guard";
import { resolveAnalyticsRange } from "@/lib/analytics/dateRange";
import { loadSearchIntelligence } from "@/lib/admin/analytics/searchIntelligence";
import { SearchAnalyticsView } from "@/components/admin/analytics/AnalyticsViews";

export const metadata = { title: "Search analytics | Administrace Šetřík" };

export default async function SearchAnalyticsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireAdminPage("/admin/analytics/search");
  const raw = await searchParams;
  const first = (key: string) => {
    const value = raw[key];
    return Array.isArray(value) ? value[0] : value;
  };
  const data = await loadSearchIntelligence(
    resolveAnalyticsRange({
      preset: first("preset"),
      from: first("from"),
      to: first("to"),
    }),
    first("query"),
  );
  return <SearchAnalyticsView data={data} />;
}
