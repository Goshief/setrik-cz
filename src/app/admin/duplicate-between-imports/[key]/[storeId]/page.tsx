import Link from "next/link";
import { requireAdminPage } from "@/lib/admin-guard";
import {
  getDuplicateBetweenImportsDetail,
  type DuplicateBetweenImportsDetailRow,
} from "@/lib/duplicateBetweenImportsDetail";
import styles from "./page.module.css";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Duplicate between imports detail (admin) | Setrik",
  description:
    "Audit detail of one duplicate candidate spanning multiple imports.",
};

type DuplicateBetweenImportsDetailPageProps = {
  params: Promise<{ key: string; storeId: string }>;
};

function formatPrice(row: DuplicateBetweenImportsDetailRow) {
  if (row.priceTotal == null) return "-";
  return `${row.priceTotal.toFixed(2)} ${row.currency ?? ""}`.trim();
}

function formatPack(row: DuplicateBetweenImportsDetailRow) {
  const parts = [
    row.packQty == null ? null : `${row.packQty}${row.packUnit ?? ""}`,
    row.unitBase == null ? null : `${row.unitBase}${row.unitBaseQty ?? ""}`,
  ].filter(Boolean);

  return parts.length > 0 ? parts.join(" / ") : "-";
}

export default async function DuplicateBetweenImportsDetailPage({
  params,
}: DuplicateBetweenImportsDetailPageProps) {
  const { supabase } = await requireAdminPage("/admin/duplicate-between-imports");
  const resolvedParams = await params;

  const duplicateKey = decodeURIComponent(resolvedParams.key);
  const storeId = decodeURIComponent(resolvedParams.storeId);

  let rows: DuplicateBetweenImportsDetailRow[] = [];
  let error: string | null = null;

  try {
    rows = await getDuplicateBetweenImportsDetail(duplicateKey, storeId, supabase);
  } catch (e) {
    error = e instanceof Error ? e.message : String(e);
  }

  return (
    <div className={styles.page}>
      <div className={styles.container}>
        <header className={styles.header}>
          <span className={styles.badge}>admin debug</span>
          <h1 className={styles.title}>Duplicate between imports detail</h1>
          <p className={styles.subtitle}>
            Candidate signal only: same <code>duplicate_candidate_key</code> in the
            same <code>store_id</code> across multiple <code>import_id</code>. Admin
            still decides whether it is a true pipeline duplicate or a legitimate
            new occurrence.
          </p>
          <div className={styles.meta}>
            <span>
              duplicate_candidate_key: <code>{duplicateKey}</code>
            </span>
            <span>
              store_id: <code>{storeId}</code>
            </span>
            <span>
              rows: <strong>{rows.length}</strong>
            </span>
          </div>
          <nav className={styles.nav} aria-label="Admin debug">
            <Link href="/admin/duplicate-between-imports">Back to report</Link>
            <Link href="/admin">Overview</Link>
            <Link href="/admin/last-import">Last imports</Link>
          </nav>
        </header>

        {error ? (
          <div className={styles.error}>{error}</div>
        ) : (
          <div className={styles.tableWrapper}>
            <table>
              <thead>
                <tr>
                  <th>import_id</th>
                  <th>batch_no</th>
                  <th>import_created_at</th>
                  <th>source</th>
                  <th>extracted_name</th>
                  <th>normalized_name</th>
                  <th>pack</th>
                  <th>price</th>
                  <th>valid_from</th>
                  <th>valid_to</th>
                </tr>
              </thead>
              <tbody>
                {rows.length === 0 ? (
                  <tr>
                    <td colSpan={10} className={styles.muted}>
                      No cross-import rows were found for this candidate group.
                    </td>
                  </tr>
                ) : (
                  rows.map((row) => (
                    <tr key={row.id}>
                      <td>
                        <code>{row.importId ?? "-"}</code>
                      </td>
                      <td>{row.batchNo ?? "-"}</td>
                      <td>{row.importCreatedAt ?? "-"}</td>
                      <td>{row.sourceType ?? row.sourceUrl ?? "-"}</td>
                      <td>{row.extractedName ?? "-"}</td>
                      <td>{row.normalizedName ?? "-"}</td>
                      <td>{formatPack(row)}</td>
                      <td>{formatPrice(row)}</td>
                      <td>{row.validFrom ?? "-"}</td>
                      <td>{row.validTo ?? "-"}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}

        {!error && rows.length > 0 ? (
          <div className={styles.audit}>
            <h2>Audit trail</h2>
            <p>
              Each row comes from <code>offers_raw</code> and carries its matched
              <code> imports</code> metadata so the collision can be checked end to
              end.
            </p>
          </div>
        ) : null}
      </div>
    </div>
  );
}
