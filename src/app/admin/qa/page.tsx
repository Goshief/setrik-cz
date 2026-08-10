import Link from "next/link";
import { formatSupabaseError } from "@/lib/formatSupabaseError";
import { isSupabaseConfigured } from "@/lib/supabaseClient";
import { fetchOffersForHome } from "@/lib/fetchOffersVisible";
import { getOfferPipelineMode } from "@/domain/offers/env";
import { requireAdminPage } from "@/lib/admin-guard";
import { todayUtcYmd } from "@/lib/fetchOffersUserFeed";
import {
  analyzeOfferRow,
  findDuplicateGroups,
  type QaSeverity,
} from "@/domain/offers/qaAnalysis";
import { canonicalProductKeyForOffer } from "@/domain/offers/normalizeName";
import { runUserFacingOfferPipeline } from "@/domain/offers/userFacingPipeline";
import styles from "./page.module.css";

export const metadata = {
  title: "QA pipeline (admin) | Šetřík",
  description: "Validace, duplicity a blokace před user-facing feedem",
};

function sevClass(s: QaSeverity): string {
  if (s === "critical") return styles.sevCritical;
  if (s === "warning") return styles.sevWarning;
  return styles.sevInfo;
}

export default async function AdminQaPage() {
  const { supabase } = await requireAdminPage("/admin/qa");
  if (!isSupabaseConfigured()) {
    return (
      <div className={styles.page}>
        <div className={styles.container}>
          <p className={styles.error}>Chybí Supabase v .env.local</p>
          <Link href="/admin">← Admin</Link>
        </div>
      </div>
    );
  }

  let errorMsg = "";
  let raw: Awaited<ReturnType<typeof fetchOffersForHome>> = [];
  try {
    raw = await fetchOffersForHome(
      undefined,
      undefined,
      undefined,
      "date_desc",
      "",
      200,
      supabase,
    );
  } catch (e) {
    errorMsg = formatSupabaseError(e);
  }

  const today = todayUtcYmd();
  const mode = getOfferPipelineMode();
  const { metrics } = runUserFacingOfferPipeline(raw, today, mode);

  const analyzed = raw.map((offer) => ({
    offer,
    issues: analyzeOfferRow(offer, today, mode),
  }));

  const problemRows = analyzed.filter((r) => r.issues.length > 0);
  const dupMap = findDuplicateGroups(raw);
  const duplicateGroups = [...dupMap.entries()].filter(([, rows]) => rows.length > 1);

  const byCanon = new Map<string, typeof raw>();
  for (const o of raw) {
    const k = canonicalProductKeyForOffer(o);
    const arr = byCanon.get(k) ?? [];
    arr.push(o);
    byCanon.set(k, arr);
  }
  const multiCanon = [...byCanon.entries()].filter(([, rows]) => rows.length > 1);

  return (
    <div className={styles.page}>
      <div className={styles.container}>
        <header className={styles.header}>
          <span className={styles.badge}>admin QA</span>
          <h1 className={styles.title}>Pipeline &amp; data QA</h1>
          <p className={styles.subtitle}>
            Režim <code>{mode}</code> · dnes UTC <code>{today}</code> · vstup{" "}
            {metrics.inputCount} → výstup {metrics.outputCount} · expirováno{" "}
            {metrics.blockedByReason.expired} · duplicity −{metrics.duplicateDropped}
          </p>
          <Link href="/" className={styles.back}>
            ← Nabídky
          </Link>
          <nav className={styles.adminNav} aria-label="Admin">
            <Link href="/admin">Přehled</Link>
            <Link href="/admin/duplicate-report">Duplicate report</Link>
            <Link href="/api/health/metrics">JSON metriky</Link>
          </nav>
        </header>

        {errorMsg ? (
          <div className={styles.error}>{errorMsg}</div>
        ) : null}

        <section className={styles.section}>
          <h2 className={styles.groupTitle}>Duplicitní identita (stejný klíč)</h2>
          <p className={styles.muted}>
            Skupiny řádků, které by se v uživatelském feedu sloučily.
          </p>
          <div className={styles.tableWrapper}>
            <table>
              <thead>
                <tr>
                  <th>Klíč</th>
                  <th>Počet</th>
                  <th>ID</th>
                </tr>
              </thead>
              <tbody>
                {duplicateGroups.map(([key, rows]) => (
                  <tr key={key}>
                    <td className={styles.muted}>
                      {key.length > 120 ? `${key.slice(0, 120)}…` : key}
                    </td>
                    <td>{rows.length}</td>
                    <td>{rows.map((r) => String(r.id)).join(", ")}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {duplicateGroups.length === 0 ? (
            <p className={styles.empty}>Žádné duplicitní identity v aktuálním výběru.</p>
          ) : null}
        </section>

        <section className={styles.section}>
          <h2 className={styles.groupTitle}>Seskupení podle kanonického produktu</h2>
          <p className={styles.muted}>
            Více nabídek se stejným normalizovaným názvem — zkontroluj konflikty cen / platností.
          </p>
          <div className={styles.tableWrapper}>
            <table>
              <thead>
                <tr>
                  <th>Kanonický klíč</th>
                  <th>Řádků</th>
                </tr>
              </thead>
              <tbody>
                {multiCanon.slice(0, 40).map(([key, rows]) => (
                  <tr key={key}>
                    <td>{key.slice(0, 160)}</td>
                    <td>{rows.length}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className={styles.section}>
          <h2 className={styles.groupTitle}>Problematické záznamy (heuristika)</h2>
          <div className={styles.tableWrapper}>
            <table>
              <thead>
                <tr>
                  <th>ID</th>
                  <th>Název</th>
                  <th>Problémy</th>
                </tr>
              </thead>
              <tbody>
                {problemRows.slice(0, 80).map(({ offer, issues }) => (
                  <tr key={String(offer.id)}>
                    <td>{String(offer.id)}</td>
                    <td>{offer.extracted_name ?? "—"}</td>
                    <td>
                      {issues.map((i) => (
                        <span key={i.code}>
                          <span className={sevClass(i.severity)}>{i.severity}</span>
                          {i.detail}
                          <br />
                        </span>
                      ))}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {problemRows.length === 0 ? (
            <p className={styles.empty}>Žádné nálezy — nebo pipeline je shodný s DB.</p>
          ) : null}
        </section>
      </div>
    </div>
  );
}
