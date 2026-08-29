import { requireAdminPage } from "@/lib/admin-guard";
import { AdminAuditTable } from "@/components/admin/tables/AdminEntityTables";

export const metadata = { title: "Audit Log | Administrace Šetřík" };

export default async function AdminAuditLogPage() {
  await requireAdminPage("/admin/administration/audit-log");
  return <AdminAuditTable />;
}
