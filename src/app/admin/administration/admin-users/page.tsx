import { requireAdminPage } from "@/lib/admin-guard";
import { AdminUsersTable } from "@/components/admin/tables/AdminEntityTables";

export const metadata = { title: "Admin Users | Administrace Šetřík" };

export default async function AdminUsersPage() {
  await requireAdminPage("/admin/administration/admin-users");
  return <AdminUsersTable />;
}
