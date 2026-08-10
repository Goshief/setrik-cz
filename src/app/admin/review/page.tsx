import Link from "next/link";
import { requireAdminPage } from "@/lib/admin-guard";

export default async function AdminReviewPage() {
  await requireAdminPage("/admin/review");

  return (
    <div style={{ padding: 24, display: "grid", gap: 12 }}>
      <h1>Admin: Review queue</h1>
      <p>Suspicious price queue, missing image queue a obsahova kontrola pred publikaci.</p>
      <p>
        Primarni API: <code>/api/admin/price-anomalies</code>, <code>/api/admin/expiry-urgency</code>,{" "}
        <code>/api/admin/content</code>.
      </p>
      <Link href="/admin">{"<-"} Zpet na admin dashboard</Link>
    </div>
  );
}
