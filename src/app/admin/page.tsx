import { Suspense } from "react";
import { requireAdminPage } from "@/lib/admin-guard";
import { listContentRegistryEntries } from "@/lib/content";
import { emptyAdminEditorData, loadAdminEditorData } from "@/lib/loadAdminEditorData";
import { loadAdminCmsDashboard } from "@/lib/loadAdminCmsDashboard";
import { AdminCmsPanel } from "@/components/admin/AdminCmsPanel";

export const metadata = {
  title: "Administrace | Šetřík",
  description: "Jednotné administrační rozhraní webu Šetřík.",
};

export default async function AdminPage() {
  const { user } = await requireAdminPage("/admin");
  const [contentListed, editorData, dashboard] = await Promise.all([
    listContentRegistryEntries().catch((error: unknown) => ({
      entries: [],
      unavailable: true,
      errorMessage: error instanceof Error ? error.message : "Obsah administrace se nepodařilo načíst.",
    })),
    loadAdminEditorData().catch(() => emptyAdminEditorData()),
    loadAdminCmsDashboard(),
  ]);

  return (
    <Suspense fallback={<div style={{ padding: 24 }}>Načítám administraci…</div>}>
      <AdminCmsPanel
        adminEmail={user.email ?? "Administrátor"}
        initialContentEntries={contentListed.entries}
        contentUnavailable={contentListed.unavailable || dashboard.contentUnavailable}
        contentLoadError={contentListed.errorMessage}
        editorData={editorData}
        dashboard={dashboard}
      />
    </Suspense>
  );
}
