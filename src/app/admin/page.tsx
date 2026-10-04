import { Suspense } from "react";
import { requireAdminPage } from "@/lib/admin-guard";
import { listContentRegistryEntries } from "@/lib/content";
import { loadAdminEditorData } from "@/lib/loadAdminEditorData";
import { loadAdminCmsDashboard } from "@/lib/loadAdminCmsDashboard";
import { AdminCmsPanel } from "@/components/admin/AdminCmsPanel";
import { readAdminRole } from "@/lib/requireAdminCapability";
import { inspectCatalogQuality } from "@/lib/offerQualityCheck";
import { todayYmdInPrague } from "@/lib/pragueDate";

export const metadata = {
  title: "Administrace | Šetřík",
  description: "Jednotné administrační rozhraní webu Šetřík.",
};

export default async function AdminPage() {
  const { user, supabase } = await requireAdminPage("/admin");
  const [contentListed, editorData, dashboard, adminRole] = await Promise.all([
    listContentRegistryEntries(),
    loadAdminEditorData(),
    loadAdminCmsDashboard(),
    readAdminRole(supabase, user.id),
  ]);
  const qualityIssues = inspectCatalogQuality(
    editorData.realItems.map((item) => ({
      id: item.offerId,
      title: item.title,
      price: item.price,
      unitPrice: item.unitPrice,
      packQuantity: item.packQuantity,
      packUnit: item.packUnit,
      imageUrl: item.imageUrl,
      validTo: item.validTo,
      loyaltyPrice: item.loyaltyPrice,
      standardPrice: item.standardPrice,
    })),
    todayYmdInPrague(),
  );

  return (
    <Suspense fallback={<div style={{ padding: 24 }}>Načítám administraci…</div>}>
      <AdminCmsPanel
        adminEmail={user.email ?? "Administrátor"}
        initialContentEntries={contentListed.entries}
        contentUnavailable={contentListed.unavailable || dashboard.contentUnavailable}
        contentLoadError={contentListed.errorMessage}
        editorData={editorData}
        dashboard={dashboard}
        adminRole={adminRole}
        qualityIssues={qualityIssues}
      />
    </Suspense>
  );
}
