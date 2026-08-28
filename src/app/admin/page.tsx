import { requireAdminPage } from "@/lib/admin-guard";
import { listContentRegistryEntries } from "@/lib/content";
import { loadAdminCmsDashboard } from "@/lib/loadAdminCmsDashboard";
import { AdminCmsPanel } from "@/components/admin/AdminCmsPanel";

export const metadata = {
  title: "Administrace | Šetřík",
  description: "Jednotné administrační rozhraní webu Šetřík.",
};

export default async function AdminPage() {
  const { user } = await requireAdminPage("/admin");
  const [contentListed, dashboard] = await Promise.all([
    listContentRegistryEntries(),
    loadAdminCmsDashboard(),
  ]);

  return (
    <AdminCmsPanel
      adminEmail={user.email ?? "Administrátor"}
      initialContentEntries={contentListed.entries}
      contentUnavailable={contentListed.unavailable || dashboard.contentUnavailable}
      contentLoadError={contentListed.errorMessage}
      dashboard={dashboard}
    />
  );
}
