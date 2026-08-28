import { AdminPlaceholderRoute } from "@/components/admin/AdminPlaceholderRoute";

type PageProps = { params: Promise<{ module: string }> };

export default async function AdminOperationsModulePage({ params }: PageProps) {
  const { module } = await params;
  return <AdminPlaceholderRoute path={`/admin/operations/${module}`} />;
}
