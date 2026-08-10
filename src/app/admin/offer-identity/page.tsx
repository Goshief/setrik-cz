import Link from "next/link";
import { requireAdminPage } from "@/lib/admin-guard";

type CanonicalRow = {
  canonical_key?: string | null;
  canonical_offer_id?: string | null;
  product_key?: string | null;
  store_key?: string | null;
  promo_key?: string | null;
  pack_key?: string | null;
  confidence?: number | string | null;
  updated_at?: string | null;
};

type MappingRow = {
  source_offer_id?: string | null;
  source_layer?: string | null;
  canonical_key?: string | null;
  match_confidence?: number | string | null;
  action?: string | null;
};

type ConflictRow = {
  source_offer_id?: string | null;
  canonical_key?: string | null;
  conflict_reason?: string | null;
  detail?: string | null;
  status?: string | null;
  created_at?: string | null;
};

export async function generateMetadata() {
  return {
    title: "Offer identity | Setrik admin",
    description: "Canonical offer identity, source mapping and merge/split diagnostics.",
  };
}

function pct(value: unknown): string {
  const n = Number(value);
  return Number.isFinite(n) ? `${Math.round(n * 100)}%` : "-";
}

function short(value: unknown, length = 36): string {
  const text = String(value ?? "-");
  return text.length <= length ? text : `${text.slice(0, length - 3)}...`;
}

export default async function OfferIdentityAdminPage() {
  const { supabase } = await requireAdminPage("/admin/offer-identity");
  const [canonicalResult, mappingResult, conflictResult] = await Promise.all([
    supabase.from("canonical_offers").select("*").order("updated_at", { ascending: false }).limit(80),
    supabase.from("offer_source_mappings").select("*").order("created_at", { ascending: false }).limit(120),
    supabase.from("offer_identity_conflicts").select("*").order("created_at", { ascending: false }).limit(60),
  ]);

  const canonical = (canonicalResult.data ?? []) as CanonicalRow[];
  const mappings = (mappingResult.data ?? []) as MappingRow[];
  const conflicts = (conflictResult.data ?? []) as ConflictRow[];
  const migrationMissing = Boolean(canonicalResult.error || mappingResult.error || conflictResult.error);

  return (
    <main style={{ minHeight: "100vh", background: "#f6f7f9", color: "#172033", padding: 24 }}>
      <div style={{ maxWidth: 1180, margin: "0 auto", display: "grid", gap: 16 }}>
        <header style={{ display: "flex", alignItems: "end", justifyContent: "space-between", gap: 16 }}>
          <div>
            <p style={{ margin: 0, color: "#667085", fontSize: 13 }}>Admin dedup diagnostics</p>
            <h1 style={{ margin: "4px 0 0", fontSize: 30, letterSpacing: 0 }}>Offer identity</h1>
          </div>
          <Link href="/admin" style={{ color: "#155eef", fontWeight: 600 }}>Zpet na admin</Link>
        </header>

        {migrationMissing ? (
          <section style={{ background: "#fff7ed", border: "1px solid #fed7aa", borderRadius: 8, padding: 14 }}>
            <strong>DB kontrakt neni dostupny.</strong>
            <p style={{ margin: "4px 0 0", color: "#9a3412" }}>
              Spust migraci <code>20260508170000_offer_identity_dedup.sql</code>, aby se zobrazila canonical identity stopa.
            </p>
          </section>
        ) : null}

        <section style={{ display: "grid", gridTemplateColumns: "repeat(4, minmax(0, 1fr))", gap: 10 }}>
          {[
            ["Canonical offers", String(canonical.length)],
            ["Source mappings", String(mappings.length)],
            ["Merged", String(mappings.filter((row) => row.action === "merged").length)],
            ["Open conflicts", String(conflicts.filter((row) => row.status === "open").length)],
          ].map(([label, value]) => (
            <div key={label} style={{ background: "#fff", border: "1px solid #e4e7ec", borderRadius: 8, padding: 14 }}>
              <div style={{ color: "#667085", fontSize: 12 }}>{label}</div>
              <div style={{ marginTop: 6, fontSize: 24, fontWeight: 700 }}>{value}</div>
            </div>
          ))}
        </section>

        <section style={{ background: "#fff", border: "1px solid #e4e7ec", borderRadius: 8, overflow: "hidden" }}>
          <div style={{ padding: 14, borderBottom: "1px solid #e4e7ec", display: "flex", justifyContent: "space-between" }}>
            <strong>Canonical offer table</strong>
            <span style={{ color: "#667085", fontSize: 13 }}>product + store + promo + pack + price + validity</span>
          </div>
          <div style={{ overflowX: "auto" }}>
            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
              <thead>
                <tr style={{ background: "#f9fafb", color: "#667085", textAlign: "left" }}>
                  {["Canonical", "Offer", "Product", "Store", "Promo", "Pack", "Confidence"].map((head) => (
                    <th key={head} style={{ padding: 10, borderBottom: "1px solid #e4e7ec" }}>{head}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {canonical.map((row) => (
                  <tr key={row.canonical_key ?? row.canonical_offer_id}>
                    <td style={{ padding: 10, borderBottom: "1px solid #eef0f3", fontWeight: 600 }}>{short(row.canonical_key)}</td>
                    <td style={{ padding: 10, borderBottom: "1px solid #eef0f3" }}>{row.canonical_offer_id}</td>
                    <td style={{ padding: 10, borderBottom: "1px solid #eef0f3" }}>{short(row.product_key, 24)}</td>
                    <td style={{ padding: 10, borderBottom: "1px solid #eef0f3" }}>{row.store_key}</td>
                    <td style={{ padding: 10, borderBottom: "1px solid #eef0f3" }}>{row.promo_key}</td>
                    <td style={{ padding: 10, borderBottom: "1px solid #eef0f3" }}>{row.pack_key}</td>
                    <td style={{ padding: 10, borderBottom: "1px solid #eef0f3" }}>{pct(row.confidence)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
          <div style={{ background: "#fff", border: "1px solid #e4e7ec", borderRadius: 8, padding: 14 }}>
            <strong>Source mappings</strong>
            <div style={{ marginTop: 12, display: "grid", gap: 8 }}>
              {mappings.slice(0, 12).map((row) => (
                <div key={`${row.source_offer_id}:${row.source_layer}`} style={{ border: "1px solid #eef0f3", borderRadius: 8, padding: 10 }}>
                  <div style={{ display: "flex", justifyContent: "space-between", gap: 8 }}>
                    <span style={{ fontWeight: 700 }}>{row.source_offer_id}</span>
                    <span>{row.action}</span>
                  </div>
                  <div style={{ color: "#667085", fontSize: 12 }}>{row.source_layer} {"->"} {short(row.canonical_key, 32)} ({pct(row.match_confidence)})</div>
                </div>
              ))}
            </div>
          </div>

          <div style={{ background: "#fff", border: "1px solid #e4e7ec", borderRadius: 8, padding: 14 }}>
            <strong>Conflict dashboard</strong>
            <div style={{ marginTop: 12, display: "grid", gap: 8 }}>
              {conflicts.slice(0, 12).map((row) => (
                <div key={`${row.source_offer_id}:${row.conflict_reason}`} style={{ border: "1px solid #eef0f3", borderRadius: 8, padding: 10 }}>
                  <div style={{ display: "flex", justifyContent: "space-between", gap: 8 }}>
                    <span style={{ fontWeight: 700 }}>{row.conflict_reason}</span>
                    <span style={{ color: row.status === "open" ? "#b42318" : "#067647" }}>{row.status}</span>
                  </div>
                  <div style={{ color: "#667085", fontSize: 12 }}>{row.source_offer_id} / {short(row.detail, 56)}</div>
                </div>
              ))}
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}
