import { requireAdminPage } from "@/lib/admin-guard";
import { loadAdminDashboardMetrics } from "@/lib/admin/dashboardMetrics";
import { AdminErrorState } from "@/components/admin/ui/AdminFeedback";
import styles from "@/components/admin/ui/adminUi.module.css";

export const metadata = { title: "System Health | Administrace Šetřík" };

export default async function AdminSystemHealthPage() {
  await requireAdminPage("/admin/engineering/system-health");
  const data = await loadAdminDashboardMetrics();

  return (
    <div className={styles.stack}>
      <div className={styles.metrics}>
        <article className={styles.metric}>
          <span>Database</span>
          <strong>{data.databaseConnected ? "Online" : "Nedostupná"}</strong>
          <small>Zdroj: ping content_entries</small>
        </article>
        <article className={styles.metric}>
          <span>Storage</span>
          <strong>
            {data.storageConnected == null ? "Neověřeno" : data.storageConnected ? "Online" : "Nedostupné"}
          </strong>
          <small>Zdroj: storage bucket product-types</small>
        </article>
      </div>
      {data.errors.length ? (
        <AdminErrorState title="Health check" message={data.errors.join(" ")} />
      ) : null}
    </div>
  );
}
