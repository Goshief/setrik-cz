import { requireAdminPage } from "@/lib/admin-guard";
import { AdminPlaceholderView } from "@/components/admin/shell/AdminShell";

export async function AdminPlaceholderRoute({ path }: { path: string }) {
  await requireAdminPage(path);
  return <AdminPlaceholderView pathname={path} />;
}
