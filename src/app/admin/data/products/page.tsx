import { requireAdminPage } from "@/lib/admin-guard";
import { AdminProductsTable } from "@/components/admin/tables/AdminEntityTables";

export const metadata = { title: "Products | Administrace Šetřík" };

export default async function AdminDataProductsPage() {
  await requireAdminPage("/admin/data/products");
  return <AdminProductsTable />;
}
