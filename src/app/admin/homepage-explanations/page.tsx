import Link from "next/link";
import { requireAdminPage } from "@/lib/admin-guard";

type TraceRow = {
  id?: string | null;
  offer_id?: string | null;
  surface?: string | null;
  displayed_explanation?: string | null;
  primary_reason_code?: string | null;
  secondary_reason_codes?: string[] | null;
  suppressed_reasons?: Array<{ code?: string; reason?: string }> | null;
  confidence_snapshot?: Record<string, unknown> | null;
  sponsored_disclosure?: Record<string, unknown> | null;
  text_variant?: string | null;
  explanation_version?: string | null;
  created_at?: string | null;
};

export async function generateMetadata() {
  return {
    title: "Homepage explanations | Setrik admin",
    description: "Audit displayed and suppressed AI homepage explanation reasons.",
  };
}

function shortDate(value: unknown): string {
  if (!value) return "-";
  const date = new Date(String(value));
  return Number.isFinite(date.getTime()) ? date.toISOString().replace("T", " ").slice(0, 16) : String(value);
}

function suppressedSummary(row: TraceRow): string {
  const suppressed = row.suppressed_reasons ?? [];
  if (suppressed.length === 0) return "-";
  return suppressed
    .slice(0, 4)
    .map((item) => `${item.code ?? "unknown"}:${item.reason ?? "suppressed"}`)
    .join(", ");
}

export default async function HomepageExplanationsAdminPage() {
  const { supabase } = await requireAdminPage("/admin/homepage-explanations");
  const tracesResult = await supabase
    .from("homepage_explanation_traces")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(80);

  const traces = (tracesResult.data ?? []) as TraceRow[];
  const migrationMissing = Boolean(tracesResult.error);

  return (
    <main style={{ minHeight: "100vh", background: "#f6f7f9", color: "#172033", padding: 24 }}>
      <div style={{ maxWidth: 1180, margin: "0 auto", display: "grid", gap: 16 }}>
        <header style={{ display: "flex", alignItems: "end", justifyContent: "space-between", gap: 16 }}>
          <div>
            <p style={{ margin: 0, color: "#667085", fontSize: 13 }}>Admin reason trace</p>
            <h1 style={{ margin: "4px 0 0", fontSize: 30, letterSpacing: 0 }}>Homepage explanations</h1>
          </div>
          <Link href="/admin" style={{ color: "#155eef", fontWeight: 600 }}>Zpet na admin</Link>
        </header>

        {migrationMissing ? (
          <section style={{ background: "#fff7ed", border: "1px solid #fed7aa", borderRadius: 8, padding: 14 }}>
            <strong>DB kontrakt neni dostupny.</strong>
            <p style={{ margin: "4px 0 0", color: "#9a3412" }}>
              Spust migraci <code>20260508160000_homepage_explanation_layer.sql</code>, aby se zobrazila auditni stopa.
            </p>
          </section>
        ) : null}

        <section style={{ display: "grid", gridTemplateColumns: "repeat(4, minmax(0, 1fr))", gap: 10 }}>
          {[
            ["Traces", String(traces.length)],
            ["Displayed", String(traces.filter((row) => row.displayed_explanation).length)],
            ["Sponsored", String(traces.filter((row) => row.sponsored_disclosure && Object.keys(row.sponsored_disclosure).length > 0).length)],
            ["Suppressed", String(traces.reduce((sum, row) => sum + (row.suppressed_reasons ?? []).length, 0))],
          ].map(([label, value]) => (
            <div key={label} style={{ background: "#fff", border: "1px solid #e4e7ec", borderRadius: 8, padding: 14 }}>
              <div style={{ color: "#667085", fontSize: 12 }}>{label}</div>
              <div style={{ marginTop: 6, fontSize: 24, fontWeight: 700 }}>{value}</div>
            </div>
          ))}
        </section>

        <section style={{ background: "#fff", border: "1px solid #e4e7ec", borderRadius: 8, overflow: "hidden" }}>
          <div style={{ padding: 14, borderBottom: "1px solid #e4e7ec", display: "flex", justifyContent: "space-between" }}>
            <strong>Displayed vs suppressed reasons</strong>
            <span style={{ color: "#667085", fontSize: 13 }}>truth, privacy, confidence and disclosure audit</span>
          </div>
          <div style={{ overflowX: "auto" }}>
            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
              <thead>
                <tr style={{ background: "#f9fafb", color: "#667085", textAlign: "left" }}>
                  {["Offer", "Displayed text", "Primary", "Secondary", "Suppressed", "Variant", "Version", "Created"].map((head) => (
                    <th key={head} style={{ padding: 10, borderBottom: "1px solid #e4e7ec" }}>{head}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {traces.map((row) => (
                  <tr key={row.id ?? `${row.offer_id}:${row.created_at}`}>
                    <td style={{ padding: 10, borderBottom: "1px solid #eef0f3", fontWeight: 600 }}>{row.offer_id}</td>
                    <td style={{ padding: 10, borderBottom: "1px solid #eef0f3", minWidth: 220 }}>
                      {row.displayed_explanation ?? <span style={{ color: "#b42318" }}>hidden</span>}
                    </td>
                    <td style={{ padding: 10, borderBottom: "1px solid #eef0f3" }}>{row.primary_reason_code ?? "-"}</td>
                    <td style={{ padding: 10, borderBottom: "1px solid #eef0f3" }}>{(row.secondary_reason_codes ?? []).join(", ") || "-"}</td>
                    <td style={{ padding: 10, borderBottom: "1px solid #eef0f3", minWidth: 220 }}>{suppressedSummary(row)}</td>
                    <td style={{ padding: 10, borderBottom: "1px solid #eef0f3" }}>{row.text_variant}</td>
                    <td style={{ padding: 10, borderBottom: "1px solid #eef0f3" }}>{row.explanation_version}</td>
                    <td style={{ padding: 10, borderBottom: "1px solid #eef0f3" }}>{shortDate(row.created_at)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </main>
  );
}
