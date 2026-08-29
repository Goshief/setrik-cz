import { requireAdminPage } from "@/lib/admin-guard";
import { loadLiveAnalytics } from "@/lib/admin/analytics/live";
import { LiveAnalyticsView } from "@/components/admin/analytics/AnalyticsViews";

export const metadata = { title: "Live | Administrace Šetřík" };

export default async function AdminLivePage() {
  await requireAdminPage("/admin/live");
  const data = await loadLiveAnalytics();
  return <LiveAnalyticsView data={data} />;
}
