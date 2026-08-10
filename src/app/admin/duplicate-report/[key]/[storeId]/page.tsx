import Link from "next/link";
import { requireAdminPage } from "@/lib/admin-guard";
import {
  getDuplicateReportDetail,
  type DuplicateReportDetailRow,
} from "@/lib/duplicateReportDetail";
import styles from "./page.module.css";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Duplicate detail (admin) | Setrik",
  description: "Detail duplicate skupiny - jednotlive nabidky",
};

interface DuplicateDetailPageProps {
  params: Promise<{ key: string; storeId: string }>;
}

export default async function DuplicateDetailPage({
  params,
}: DuplicateDetailPageProps) {
  const { supabase } = await requireAdminPage("/admin/duplicate-report");
  const resolvedParams = await params;

  const duplicateKey = decodeURIComponent(resolvedParams.key);
  const storeId = decodeURIComponent(resolvedParams.storeId);

  let rows: DuplicateReportDetailRow[] = [];
  let error: string | null = null;

  try {
    rows = await getDuplicateReportDetail(duplicateKey, storeId, supabase);
  } catch (e) {
    error = e instanceof Error ? e.message : String(e);
  }

  return (
    <div className={styles.page}>
      <div className={styles.container}>
        <header className={styles.header}>
          <span className={styles.badge}>admin</span>
          <h1 className={styles.title}>Duplicate - detail skupiny</h1>
          <p className={styles.subtitle}>
            duplicate_candidate_key: <code>{duplicateKey}</code>
            <br />
            store_id: <code>{storeId}</code>
            <br />
            Pocet nabidek: <strong>{rows.length || 0}</strong>
          </p>
          <nav className={styles.nav}>
            <Link href="/admin/duplicate-report" className={styles.back}>
              {"<-"} Zpet na duplicate report
            </Link>
            <Link href="/admin">Prehled nastroju</Link>
          </nav>
        </header>

        {error ? (
          <div className={styles.error}>
            <strong>Chyba dotazu:</strong> {error}
          </div>
        ) : (
          <div className={styles.tableWrap}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th>extracted_name</th>
                  <th>normalized_name</th>
                  <th>brand</th>
                  <th>category</th>
                  <th>subcategory</th>
                  <th className={styles.num}>cena</th>
                  <th>pack/unit</th>
                  <th>valid_from</th>
                  <th>valid_to</th>
                  <th>pipeline_version</th>
                  <th>pipeline_note</th>
                  <th>import_id</th>
                </tr>
              </thead>
              <tbody>
                {rows.length === 0 ? (
                  <tr>
                    <td colSpan={12} style={{ color: "#6b7280" }}>
                      Zadne nabidky v teto skupine.
                    </td>
                  </tr>
                ) : (
                  rows.map((r) => (
                    <tr key={r.id}>
                      <td>
                        <code style={{ fontSize: 12 }}>{r.extracted_name}</code>
                      </td>
                      <td>
                        <code style={{ fontSize: 12 }}>
                          {r.normalized_name || "-"}
                        </code>
                      </td>
                      <td>
                        <code style={{ fontSize: 12 }}>{r.brand || "-"}</code>
                      </td>
                      <td>
                        <code style={{ fontSize: 12 }}>{r.category || "-"}</code>
                      </td>
                      <td>
                        <code style={{ fontSize: 12 }}>
                          {r.subcategory || "-"}
                        </code>
                      </td>
                      <td className={styles.num}>
                        {r.price_total !== null
                          ? `${r.price_total.toFixed(2)} ${r.currency || ""}`
                          : "-"}
                      </td>
                      <td>
                        <code style={{ fontSize: 12 }}>
                          {r.pack_qty}
                          {r.pack_unit} / {r.unit_base}
                          {r.unit_base_qty}
                        </code>
                      </td>
                      <td>
                        <code style={{ fontSize: 12 }}>{r.valid_from || "-"}</code>
                      </td>
                      <td>
                        <code style={{ fontSize: 12 }}>{r.valid_to || "-"}</code>
                      </td>
                      <td>
                        <code style={{ fontSize: 12 }}>
                          {r.pipeline_version || "-"}
                        </code>
                      </td>
                      <td>
                        <code style={{ fontSize: 12 }}>
                          {r.pipeline_note || "-"}
                        </code>
                      </td>
                      <td>
                        <code style={{ fontSize: 12 }}>{r.import_id || "-"}</code>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
