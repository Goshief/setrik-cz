import Link from "next/link";
import { requireAdminPage } from "@/lib/admin-guard";
import { loadHomepagePageData } from "@/lib/loadHomepagePageData";
import {
  ORGANIC_RANKING_FORBIDDEN_INPUTS,
  RANKING_CONTRACT_VERSION,
  RANKING_SURFACE_RELATIONSHIP,
} from "@/lib/rankingContract";

export default async function AdminHomepagePage() {
  await requireAdminPage("/admin/homepage");
  const preview = await loadHomepagePageData({
    q: "",
    store: "",
    sort: "relevance_desc",
    cardOnly: false,
    photoOnly: false,
    withOriginalOnly: false,
    testMode: false,
    testRunId: "",
    page: 1,
    limit: 12,
  });

  return (
    <div style={{ padding: 24, display: "grid", gap: 12 }}>
      <h1>Admin: Homepage</h1>
      <p>Rizeni homepage relevance, topovani, conditional ordering a obsahovych override.</p>
      <section style={{ display: "grid", gap: 8 }}>
        <h2>Ranking contract</h2>
        <p>
          Version: <code>{RANKING_CONTRACT_VERSION}</code>
          {" | "}
          fallback: <code>{preview.fallbackReason ? "active" : "inactive"}</code>
        </p>
        <p>
          Snapshot: <code>{preview.snapshot.feedSnapshotId}</code>
          {" | "}
          ranking: <code>{preview.snapshot.rankingSnapshotId}</code>
          {" | "}
          data as of: <code>{preview.snapshot.dataAsOfYmd}</code>
        </p>
        <ul>
          {Object.entries(RANKING_SURFACE_RELATIONSHIP).map(([surface, rule]) => (
            <li key={surface}>
              <strong>{surface}</strong>: {rule}
            </li>
          ))}
        </ul>
        <p>
          Forbidden organic inputs: {ORGANIC_RANKING_FORBIDDEN_INPUTS.join(", ")}
        </p>
      </section>
      <section style={{ display: "grid", gap: 8 }}>
        <h2>Rank explainability preview</h2>
        <div style={{ overflowX: "auto" }}>
          <table style={{ borderCollapse: "collapse", width: "100%", minWidth: 760 }}>
            <thead>
              <tr>
                {["Rank", "Offer", "Score", "Organic", "Personalization", "Penalties", "Sponsored", "Reasons"].map((head) => (
                  <th key={head} style={{ textAlign: "left", padding: 8, borderBottom: "1px solid #d0d5dd" }}>
                    {head}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {preview.debugEntries.map((entry, index) => (
                <tr key={entry.id}>
                  <td style={{ padding: 8, borderBottom: "1px solid #eaecf0" }}>{index + 1}</td>
                  <td style={{ padding: 8, borderBottom: "1px solid #eaecf0" }}>{entry.title}</td>
                  <td style={{ padding: 8, borderBottom: "1px solid #eaecf0" }}>{entry.score}</td>
                  <td style={{ padding: 8, borderBottom: "1px solid #eaecf0" }}>{entry.audit.aiRelevanceScore}</td>
                  <td style={{ padding: 8, borderBottom: "1px solid #eaecf0" }}>
                    {entry.audit.cartMatchScore + entry.audit.watchlistScore + entry.audit.clickHistoryScore}
                  </td>
                  <td style={{ padding: 8, borderBottom: "1px solid #eaecf0" }}>
                    {(entry.audit.inferredPricePenalty ?? 0) + (entry.audit.priceAnomalyPenalty ?? 0)}
                  </td>
                  <td style={{ padding: 8, borderBottom: "1px solid #eaecf0" }}>
                    {entry.audit.sponsoredPriority ? `eligible:${entry.audit.sponsoredPriority}` : "organic"}
                  </td>
                  <td style={{ padding: 8, borderBottom: "1px solid #eaecf0" }}>
                    {entry.reasons.slice(0, 4).join(", ")}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
      <p>
        Primarni API: <code>/api/admin/editorial</code>, <code>/api/admin/content</code>,{" "}
        <code>/api/admin/session-memory</code>.
      </p>
      <Link href="/admin">{"<-"} Zpet na admin dashboard</Link>
    </div>
  );
}
