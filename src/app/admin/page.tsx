import { Suspense } from "react";
import { requireAdminPage } from "@/lib/admin-guard";
import { listContentRegistryEntries } from "@/lib/content";
import { loadAdminEditorData, type AdminEditorData } from "@/lib/loadAdminEditorData";
import { loadAdminCmsDashboard } from "@/lib/loadAdminCmsDashboard";
import { AdminCmsPanel } from "@/components/admin/AdminCmsPanel";

export const metadata = {
  title: "Administrace | Šetřík",
  description: "Jednotné administrační rozhraní webu Šetřík.",
};

export default async function AdminPage() {
  const { user } = await requireAdminPage("/admin");
  // Keep authorization fail-closed above. Once admitted, a failed optional
  // editor query must not bring down the entire administrative dashboard.
  // Never silently present an empty catalog as successful data.
  let editorUnavailable = false;
  const [contentListed, editorData, dashboard] = await Promise.all([
    listContentRegistryEntries(),
    loadAdminEditorData().catch((error): AdminEditorData => {
      editorUnavailable = true;
      console.error("[admin] editor data unavailable", error);
      return {
        homepageItems: [],
        realItems: [],
        debugItems: [],
        missingImageItems: [],
        featuredItems: [],
        hiddenItems: [],
        homepagePreviewCount: 0,
        publicHomepageCount: 0,
        homepageOrderUpdatedAt: null,
        homepageOrderHasDraft: false,
      };
    }),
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
        editorUnavailable={editorUnavailable}
      />
    </Suspense>
  );
}
