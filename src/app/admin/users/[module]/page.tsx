import { AdminPlaceholderRoute } from "@/components/admin/AdminPlaceholderRoute";

type PageProps = { params: Promise<{ module: string }> };

export default async function AdminUsersModulePage({ params }: PageProps) {
  const { module } = await params;
  return <AdminPlaceholderRoute path={`/admin/users/${module}`} />;
}
