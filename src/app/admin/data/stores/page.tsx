import { requireAdminPage } from "@/lib/admin-guard";
import { AdminStoresTable } from "@/components/admin/tables/AdminEntityTables";

export const metadata = { title: "Stores | Administrace Šetřík" };

export default async function AdminDataStoresPage() {
  await requireAdminPage("/admin/data/stores");
  return <AdminStoresTable />;
}
