import Link from "next/link";
import { requireAdminPage } from "@/lib/admin-guard";

export default async function AdminOffersPage() {
  await requireAdminPage("/admin/offers");

  return (
    <div style={{ padding: 24, display: "grid", gap: 12 }}>
      <h1>Admin: Nabidky</h1>
      <p>Sprava produktu, cen pred/po/karta, promo typu, featured priority a campaign window.</p>
      <p>
        Primarni API: <code>/api/admin/editorial</code>, <code>/api/admin/price-history</code>,{" "}
        <code>/api/admin/price-anomalies</code>.
      </p>
      <Link href="/admin">{"<-"} Zpet na admin dashboard</Link>
    </div>
  );
}
