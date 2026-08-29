import { redirect } from "next/navigation";
import { requireAdminPage } from "@/lib/admin-guard";
import { loadAdminDashboardMetrics } from "@/lib/admin/dashboardMetrics";
import { AdminDashboardView } from "@/components/admin/AdminDashboardView";

export const metadata = {
  title: "Dashboard | Administrace Šetřík",
  description: "Přehled produkčních metrik administrace Šetřík.",
};

type PageProps = {
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
};

function firstParam(value: string | string[] | undefined): string {
  return Array.isArray(value) ? value[0] ?? "" : value ?? "";
}

export default async function AdminDashboardPage({ searchParams }: PageProps) {
  await requireAdminPage("/admin");
  const params = (await searchParams) ?? {};
  const sekce = firstParam(params.sekce) || firstParam(params.section);
  if (sekce) {
    const next = new URLSearchParams();
    next.set("sekce", sekce);
    const offerId = firstParam(params.offerId).trim();
    if (offerId) next.set("offerId", offerId);
    redirect(`/admin/content?${next.toString()}`);
  }

  const data = await loadAdminDashboardMetrics();
  return <AdminDashboardView data={data} />;
}
