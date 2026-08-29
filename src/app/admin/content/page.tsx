import { requireAdminPage } from "@/lib/admin-guard";
import { listContentRegistryEntries } from "@/lib/content";
import { loadAdminCmsDashboard } from "@/lib/loadAdminCmsDashboard";
import { AdminCmsPanel } from "@/components/admin/AdminCmsPanel";

export const metadata = {
  title: "Content | Administrace Šetřík",
  description: "Texty, homepage, navigace a SEO webu Šetřík.",
};

export default async function AdminContentPage() {
  const { user } = await requireAdminPage("/admin/content");
  const [contentListed, dashboard] = await Promise.all([
    listContentRegistryEntries(),
    loadAdminCmsDashboard(),
  ]);

  return (
    <AdminCmsPanel
      embedded
      adminEmail={user.email ?? "Administrátor"}
      initialContentEntries={contentListed.entries}
      contentUnavailable={contentListed.unavailable || dashboard.contentUnavailable}
      contentLoadError={contentListed.errorMessage}
      dashboard={dashboard}
    />
  );
}
