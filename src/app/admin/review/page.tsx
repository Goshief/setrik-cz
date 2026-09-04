import Link from "next/link";
import { requireAdminPage } from "@/lib/admin-guard";
import { ProductMatchReviewQueue } from "@/components/admin/ProductMatchReviewQueue";

export const metadata = {
  title: "Review queue | Administrace Šetřík",
  description: "Lidská kontrola nejistých automatických rozhodnutí.",
};

export default async function AdminReviewPage() {
  await requireAdminPage("/admin/review");

  return (
    <main style={{ padding: 24, display: "grid", gap: 20, maxWidth: 1100, margin: "0 auto" }}>
      <div style={{ display: "flex", justifyContent: "space-between", gap: 16, alignItems: "start" }}>
        <div>
          <p style={{ margin: 0, color: "#667085", fontSize: 13 }}>Admin · Bod 11</p>
          <h1 style={{ margin: "4px 0 0" }}>Review queue produktů</h1>
          <p style={{ color: "#475467" }}>
            Sem jdou jen případy, které matcher nechce automaticky přiřadit. Potvrzení nebo výběr jiného produktu
            okamžitě opraví vazbu nabídka → store product → canonical product.
          </p>
        </div>
        <Link href="/admin">Zpět na admin dashboard</Link>
      </div>
      <ProductMatchReviewQueue />
    </main>
  );
}
