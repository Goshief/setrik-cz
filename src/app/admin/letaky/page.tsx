import Link from "next/link";
import { requireAdminPage } from "@/lib/admin-guard";
import { loadLeafletHealth } from "@/lib/leafletHealth";

export const dynamic = "force-dynamic";

export default async function AdminLeafletsPage() {
  await requireAdminPage("/admin/letaky");
  const report = await loadLeafletHealth();
  return (
    <main style={{ maxWidth: 1100, margin: "0 auto", padding: "32px 16px 64px" }}>
      <p><Link href="/admin">← Admin</Link></p>
      <h1>Letáky — ingest health</h1>
      <p>Stav k {report.todayYmd}. Aktivních dokumentů: <strong>{report.activeTotal}</strong>. Celkem: <strong>{report.healthy ? "OK" : "POZOR"}</strong>.</p>
      <div style={{ overflowX: "auto" }}>
        <table style={{ width: "100%", borderCollapse: "collapse" }}>
          <thead><tr><th align="left">Retailer</th><th>Aktivní</th><th>Dokumenty</th><th align="left">Nejnovější import</th><th align="left">Max. valid_to</th><th>Stav</th></tr></thead>
          <tbody>
            {report.retailers.map((row) => (
              <tr key={row.retailerId} style={{ borderTop: "1px solid rgba(0,0,0,.12)" }}>
                <td style={{ padding: "10px 4px" }}><strong>{row.retailerId}</strong></td><td align="center">{row.activeCount}</td><td align="center">{row.documentCount}</td><td>{row.latestCreatedAt ?? "—"}</td><td>{row.maxValidTo ?? "—"}</td><td align="center"><strong>{row.status}</strong></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p style={{ marginTop: 24, opacity: .7 }}>Ingest je plánovaný každé 3 hodiny přes GitHub Actions. Chybějící nebo stale retailer je vidět zde bez zpřístupnění service-role dat veřejnosti.</p>
    </main>
  );
}
