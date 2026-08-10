import { requireAdminPage } from "@/lib/admin-guard";
import { AdminImagesClient } from "@/components/admin/AdminImagesClient";

export const metadata = {
  title: "Sprava obrazku produktu | Setrik admin",
  description: "Admin workflow pro rucni obrazkove override bez uprav offers_raw.",
};

export default async function AdminImagesPage() {
  await requireAdminPage("/admin/images");
  return <AdminImagesClient />;
}
