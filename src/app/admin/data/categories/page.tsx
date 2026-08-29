import { requireAdminPage } from "@/lib/admin-guard";
import { AdminCategoriesTable } from "@/components/admin/tables/AdminEntityTables";

export const metadata = { title: "Categories | Administrace Šetřík" };

export default async function AdminDataCategoriesPage() {
  await requireAdminPage("/admin/data/categories");
  return <AdminCategoriesTable />;
}
