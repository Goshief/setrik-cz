import { requireAdminPage } from "@/lib/admin-guard";
import { WebAnalyticsPanel } from "@/components/admin/WebAnalyticsPanel";

export const metadata = {
  title: "Webová analytika | Administrace",
  description: "First-party přehled návštěvnosti webu Šetřík.",
};

export default async function AdminAnalyticsPage() {
  const { user } = await requireAdminPage("/admin/analytics");
  return <WebAnalyticsPanel adminEmail={user.email ?? "Administrátor"} />;
}
