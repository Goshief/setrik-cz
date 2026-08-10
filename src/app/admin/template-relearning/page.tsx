import Link from "next/link";
import { requireAdminPage } from "@/lib/admin-guard";

type LineageRow = {
  template_id?: string | null;
  version?: string | null;
  parent_template_id?: string | null;
  status?: string | null;
  retailer_id?: string | null;
  country?: string | null;
  branch_format?: string | null;
  confidence_prior?: number | string | null;
  old_template_weight?: number | string | null;
  drift_sensitivity?: number | string | null;
  created_at?: string | null;
};

type KpiRow = {
  week_id?: string | null;
  template_id?: string | null;
  reject_rate?: number | string | null;
  admin_corrections?: number | string | null;
  watchlist_mute_hours?: number | string | null;
  ocr_rescue_precision?: number | string | null;
  confidence?: number | string | null;
  muted_features?: string[] | null;
};

type CorpusRow = {
  id?: string | null;
  template_id?: string | null;
  priority?: string | null;
  sampled?: boolean | null;
  successful_pairing_ids?: string[] | null;
  failed_pairing_ids?: string[] | null;
  stale_zones?: string[] | null;
};

export async function generateMetadata() {
  return {
    title: "Template relearning | Setrik admin",
    description: "Lineage, KPI recovery and replay controls for retailer template recovery.",
  };
}

function numberValue(value: unknown): number {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

function percent(value: unknown): string {
  return `${Math.round(numberValue(value) * 100)}%`;
}

function shortDate(value: unknown): string {
  if (!value) return "-";
  const date = new Date(String(value));
  return Number.isFinite(date.getTime()) ? date.toISOString().slice(0, 10) : String(value);
}

export default async function TemplateRelearningAdminPage() {
  const { supabase } = await requireAdminPage("/admin/template-relearning");

  const [lineageResult, kpiResult, corpusResult] = await Promise.all([
    supabase.from("template_lineage").select("*").order("created_at", { ascending: false }).limit(12),
    supabase.from("recovery_confidence_history").select("*").order("captured_at", { ascending: false }).limit(12),
    supabase.from("replay_corpus_versions").select("*").order("created_at", { ascending: false }).limit(8),
  ]);

  const lineage = (lineageResult.data ?? []) as LineageRow[];
  const kpis = (kpiResult.data ?? []) as KpiRow[];
  const corpus = (corpusResult.data ?? []) as CorpusRow[];
  const migrationMissing = Boolean(lineageResult.error || kpiResult.error || corpusResult.error);
  const latest = kpis[0];

  return (
    <main style={{ minHeight: "100vh", background: "#f6f7f9", color: "#172033", padding: 24 }}>
      <div style={{ maxWidth: 1180, margin: "0 auto", display: "grid", gap: 16 }}>
        <header style={{ display: "flex", alignItems: "end", justifyContent: "space-between", gap: 16 }}>
          <div>
            <p style={{ margin: 0, color: "#667085", fontSize: 13 }}>Admin recovery health</p>
            <h1 style={{ margin: "4px 0 0", fontSize: 30, letterSpacing: 0 }}>Template relearning</h1>
          </div>
          <Link href="/admin" style={{ color: "#155eef", fontWeight: 600 }}>Zpet na admin</Link>
        </header>

        {migrationMissing ? (
          <section style={{ background: "#fff7ed", border: "1px solid #fed7aa", borderRadius: 8, padding: 14 }}>
            <strong>DB kontrakt neni dostupny.</strong>
            <p style={{ margin: "4px 0 0", color: "#9a3412" }}>
              Spust migraci <code>20260508120000_template_self_relearning.sql</code>, aby se zobrazila runtime data.
            </p>
          </section>
        ) : null}

        <section style={{ display: "grid", gridTemplateColumns: "repeat(4, minmax(0, 1fr))", gap: 10 }}>
          {[
            ["Confidence", percent(latest?.confidence)],
            ["Reject rate", percent(latest?.reject_rate)],
            ["Corrections", String(latest?.admin_corrections ?? 0)],
            ["Mute hours", String(latest?.watchlist_mute_hours ?? 0)],
          ].map(([label, value]) => (
            <div key={label} style={{ background: "#fff", border: "1px solid #e4e7ec", borderRadius: 8, padding: 14 }}>
              <div style={{ color: "#667085", fontSize: 12 }}>{label}</div>
              <div style={{ marginTop: 6, fontSize: 24, fontWeight: 700 }}>{value}</div>
            </div>
          ))}
        </section>

        <section style={{ background: "#fff", border: "1px solid #e4e7ec", borderRadius: 8, overflow: "hidden" }}>
          <div style={{ padding: 14, borderBottom: "1px solid #e4e7ec", display: "flex", justifyContent: "space-between" }}>
            <strong>Lineage timeline</strong>
            <span style={{ color: "#667085", fontSize: 13 }}>drift v1 - recovery v2 - reinforced v3</span>
          </div>
          <div style={{ overflowX: "auto" }}>
            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
              <thead>
                <tr style={{ background: "#f9fafb", color: "#667085", textAlign: "left" }}>
                  {["Template", "Branch", "Parent", "Status", "Confidence", "Old weight", "Drift", "Created"].map((head) => (
                    <th key={head} style={{ padding: 10, borderBottom: "1px solid #e4e7ec" }}>{head}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {lineage.map((row) => (
                  <tr key={`${row.template_id}:${row.created_at}`}>
                    <td style={{ padding: 10, borderBottom: "1px solid #eef0f3", fontWeight: 600 }}>{row.template_id}</td>
                    <td style={{ padding: 10, borderBottom: "1px solid #eef0f3" }}>{row.retailer_id}/{row.country}/{row.branch_format}</td>
                    <td style={{ padding: 10, borderBottom: "1px solid #eef0f3" }}>{row.parent_template_id ?? "-"}</td>
                    <td style={{ padding: 10, borderBottom: "1px solid #eef0f3" }}>{row.status}</td>
                    <td style={{ padding: 10, borderBottom: "1px solid #eef0f3" }}>{percent(row.confidence_prior)}</td>
                    <td style={{ padding: 10, borderBottom: "1px solid #eef0f3" }}>{percent(row.old_template_weight)}</td>
                    <td style={{ padding: 10, borderBottom: "1px solid #eef0f3" }}>{percent(row.drift_sensitivity)}</td>
                    <td style={{ padding: 10, borderBottom: "1px solid #eef0f3" }}>{shortDate(row.created_at)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
          <div style={{ background: "#fff", border: "1px solid #e4e7ec", borderRadius: 8, padding: 14 }}>
            <strong>Confidence recovery graph</strong>
            <div style={{ marginTop: 12, display: "grid", gap: 8 }}>
              {kpis.map((row) => (
                <div key={`${row.template_id}:${row.week_id}`} style={{ display: "grid", gridTemplateColumns: "88px 1fr 54px", gap: 10, alignItems: "center" }}>
                  <span style={{ color: "#667085", fontSize: 12 }}>{row.week_id}</span>
                  <span style={{ height: 10, background: "#eef2ff", borderRadius: 999, overflow: "hidden" }}>
                    <span style={{ display: "block", width: percent(row.confidence), height: "100%", background: "#155eef" }} />
                  </span>
                  <span style={{ textAlign: "right", fontVariantNumeric: "tabular-nums" }}>{percent(row.confidence)}</span>
                </div>
              ))}
            </div>
          </div>

          <div style={{ background: "#fff", border: "1px solid #e4e7ec", borderRadius: 8, padding: 14 }}>
            <strong>Feature reactivation status</strong>
            <div style={{ marginTop: 12, display: "grid", gap: 8 }}>
              {kpis.map((row) => (
                <div key={`${row.template_id}:${row.week_id}:features`} style={{ border: "1px solid #eef0f3", borderRadius: 8, padding: 10 }}>
                  <div style={{ display: "flex", justifyContent: "space-between", gap: 8 }}>
                    <span>{row.week_id}</span>
                    <span style={{ color: "#667085" }}>{percent(row.ocr_rescue_precision)} OCR</span>
                  </div>
                  <div style={{ marginTop: 6, color: "#475467", fontSize: 12 }}>
                    {(row.muted_features ?? []).length > 0 ? (row.muted_features ?? []).join(", ") : "all downstream features active"}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section style={{ background: "#fff", border: "1px solid #e4e7ec", borderRadius: 8, padding: 14 }}>
          <strong>Replay sampling controls</strong>
          <div style={{ marginTop: 12, display: "grid", gridTemplateColumns: "repeat(4, minmax(0, 1fr))", gap: 8 }}>
            {corpus.map((row) => (
              <div key={row.id} style={{ border: "1px solid #eef0f3", borderRadius: 8, padding: 10 }}>
                <div style={{ fontWeight: 700 }}>{row.priority}</div>
                <div style={{ color: "#667085", fontSize: 12 }}>{row.template_id}</div>
                <div style={{ marginTop: 8, fontSize: 12 }}>
                  ok {(row.successful_pairing_ids ?? []).length} / fail {(row.failed_pairing_ids ?? []).length} / stale {(row.stale_zones ?? []).length}
                </div>
                <div style={{ marginTop: 6, color: row.sampled ? "#067647" : "#b42318", fontSize: 12 }}>
                  {row.sampled ? "sampled" : "full replay"}
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>
    </main>
  );
}
