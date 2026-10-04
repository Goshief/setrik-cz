import { Suspense } from "react";
import { loadOptionalAdminData } from "@/lib/loadOptionalAdminData";
import { requireAdminPage } from "@/lib/admin-guard";
import { listContentRegistryEntries } from "@/lib/content";
import { loadAdminEditorData } from "@/lib/loadAdminEditorData";
import { loadAdminCmsDashboard } from "@/lib/loadAdminCmsDashboard";
import { AdminCmsPanel } from "@/components/admin/AdminCmsPanel";
import { adminSectionNeedsEditor } from "@/lib/adminEditorSection";

export const metadata = {
  title: "Administrace | Šetřík",
  description: "Jednotné administrační rozhraní webu Šetřík.",
};

export default async function AdminPage({
  searchParams,
}: { searchParams?: Promise<{ sekce?: string | string[]; section?: string | string[] }> }) {
  const { user } = await requireAdminPage("/admin");
  const query = await searchParams;
  const needsEditor = adminSectionNeedsEditor(query?.sekce) || adminSectionNeedsEditor(query?.section);
  const [contentListed, editorData, dashboard] = await Promise.all([
    listContentRegistryEntries({ preview: true }),
    needsEditor ? loadOptionalAdminData(loadAdminEditorData) : Promise.resolve(null),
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
        editorDataDeferred={!needsEditor}
        dashboard={dashboard}
      />
    </Suspense>
  );
}
