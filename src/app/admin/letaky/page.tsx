import Link from "next/link";
import { requireAdminPage } from "@/lib/admin-guard";
import { LeafletAdmin } from "@/components/admin/LeafletAdmin";

export const metadata = {
  title: "Letáky | Administrace",
};

export default async function AdminLeafletsPage() {
  await requireAdminPage("/admin/letaky");

  return (
    <main style={{ width: "min(1100px, calc(100% - 32px))", margin: "0 auto", padding: "28px 0 64px", display: "grid", gap: 18 }}>
      <p style={{ margin: 0 }}><Link href="/admin?sekce=letaky">← Administrace</Link></p>
      <header>
        <h1 style={{ margin: 0 }}>Letáky</h1>
      </header>
      <LeafletAdmin />
    </main>
  );
}
