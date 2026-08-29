import { requireAdminPage } from "@/lib/admin-guard";
import { AdminOffersTable } from "@/components/admin/tables/AdminEntityTables";

export const metadata = { title: "Offers | Administrace Šetřík" };

export default async function AdminDataOffersPage() {
  await requireAdminPage("/admin/data/offers");
  return <AdminOffersTable />;
}
