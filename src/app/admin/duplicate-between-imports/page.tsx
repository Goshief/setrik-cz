import Link from "next/link";
import { formatDateCs } from "@/lib/offerDisplay";
import { requireAdminPage } from "@/lib/admin-guard";
import { getDuplicateBetweenImportsReport } from "@/lib/duplicateBetweenImportsReport";
import styles from "./page.module.css";

export const metadata = {
  title: "Duplicate between imports (admin) | Šetřík",
  description: "Debug: přehled z offers_duplicate_between_imports",
};

export default async function DuplicateBetweenImportsPage() {
  const { supabase } = await requireAdminPage(
    "/admin/duplicate-between-imports",
  );

  let rows: Awaited<ReturnType<typeof getDuplicateBetweenImportsReport>> = [];
  let error: string | null = null;
  try {
    rows = await getDuplicateBetweenImportsReport(200, supabase);
  } catch (cause) {
    error = cause instanceof Error ? cause.message : String(cause);
  }

  return (
    <div className={styles.page}>
      <div className={styles.container}>
        <header className={styles.header}>
          <span className={styles.badge}>admin debug</span>
          <h1 className={styles.title}>Duplicate between imports</h1>
          <p className={styles.subtitle}>
            Zdroj: <code>public.offers_duplicate_between_imports</code> · řazení{' '}
            <code>import_count DESC, cnt DESC</code> · limit <code>200</code>
          </p>
          <p className={styles.subtitle}>
            Kandidát znamená same <code>duplicate_candidate_key</code> a obchod
            napříč více importy; jde o signál ke kontrole, ne automatický verdikt.
          </p>
          <Link href="/" className={styles.back}>
            ← Zpět na nabídky
          </Link>
          <nav className={styles.adminNav} aria-label="Admin debug">
            <Link href="/admin">Přehled</Link>
            <Link href="/admin/last-import">Poslední importy</Link>
            <Link href="/admin/duplicate-report">Duplicate report</Link>
          </nav>
        </header>

        {error ? (
          <div className={styles.error}>
            {error}
            <br />
            <span className={styles.muted}>
              Zkontroluj view v Supabase a migraci{' '}
              <code>sql/033_admin_access.sql</code>.
            </span>
          </div>
        ) : (
          <div className={styles.tableWrapper}>
            <table>
              <thead>
                <tr>
                  <th>duplicate_candidate_key</th>
                  <th>store_id</th>
                  <th>cnt</th>
                  <th>import_count</th>
                  <th>imports</th>
                  <th>sample offers</th>
                  <th>first_valid_from</th>
                  <th>last_valid_to</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row, i) => (
                  <tr
                    key={`${row.duplicate_candidate_key ?? "null"}-${row.store_id ?? "null"}-${i}`}
                  >
                    <td className={styles.keyCell}>
                      <Link href={`/admin/duplicate-between-imports/${encodeURIComponent(row.duplicate_candidate_key)}/${encodeURIComponent(row.store_id)}`}>
                        {row.duplicate_candidate_key}
                      </Link>
                    </td>
                    <td>
                      {row.store_id}
                    </td>
                    <td>{Number(row.cnt)}</td>
                    <td>{Number(row.import_count)}</td>
                    <td>{row.imports.map((item) => item.importId).join(", ") || "–"}</td>
                    <td>{row.sampleOffers.map((offer) => offer.extractedName ?? offer.id).join(", ") || "–"}</td>
                    <td>
                      {row.first_valid_from
                        ? formatDateCs(row.first_valid_from)
                        : "–"}
                    </td>
                    <td>
                      {row.last_valid_to ? formatDateCs(row.last_valid_to) : "–"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {!error && rows.length === 0 && (
          <p className={styles.empty}>
            No duplicate candidates between imports were found. The report is
            empty, but the page is healthy.
          </p>
        )}
      </div>
    </div>
  );
}
