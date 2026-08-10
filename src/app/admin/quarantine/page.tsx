import Link from "next/link";
import { requireAdminPage } from "@/lib/admin-guard";
import { getAdminQuarantineRows } from "@/lib/quarantineAdmin";
import styles from "../last-import/page.module.css";

export const dynamic = "force-dynamic";

export default async function QuarantineAdminPage({
  searchParams,
}: {
  searchParams?: Promise<{ reason?: string }>;
}) {
  await requireAdminPage("/admin/quarantine");

  const params = (await searchParams) ?? {};
  const reason = params.reason?.trim() ?? "";

  let rows: Awaited<ReturnType<typeof getAdminQuarantineRows>> = [];
  let error: string | null = null;

  try {
    rows = await getAdminQuarantineRows({
      reason: reason || undefined,
      limit: 100,
    });
  } catch (e) {
    error = e instanceof Error ? e.message : String(e);
  }

  return (
    <div className={styles.page}>
      <div className={styles.container}>
        <header className={styles.header}>
          <span className={styles.badge}>admin</span>
          <h1 className={styles.title}>Quarantine</h1>
          <p className={styles.subtitle}>
            Přehled chybových řádků z offers_quarantine.
          </p>

          <nav className={styles.nav}>
            <Link href="/admin">Přehled nástrojů</Link>
            <Link href="/admin/last-import">Importy</Link>
          </nav>

          <form method="get">
            <input
              type="text"
              name="reason"
              defaultValue={reason}
              placeholder="reason"
            />
            <button type="submit">Filtrovat</button>
            {reason ? <Link href="/admin/quarantine">Zrušit filtr</Link> : null}
          </form>
        </header>

        {error ? (
          <div className={styles.error}>
            <strong>Chyba dotazu:</strong> {error}
            <br />
            <span style={{ fontSize: 13 }}>
              Ověř migrace <code>sql/041_quarantine_contract.sql</code>,{" "}
              <code>sql/042_quarantine_rls.sql</code> a admin přístup.
            </span>
          </div>
        ) : (
          <div className={styles.tableWrap}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th>import_id</th>
                  <th>created_at</th>
                  <th>reason</th>
                  <th>payload</th>
                </tr>
              </thead>
              <tbody>
                {rows.length === 0 ? (
                  <tr>
                    <td colSpan={4} style={{ color: "#6b7280" }}>
                      Žádné řádky v <code>offers_quarantine</code>
                      {reason ? <> pro reason <code>{reason}</code></> : null}.
                    </td>
                  </tr>
                ) : (
                  rows.map((row) => (
                    <tr key={row.id}>
                      <td>{row.import_id}</td>
                      <td>{row.created_at}</td>
                      <td>{row.reason}</td>
                      <td className={styles.meta}>
                        {row.payload ? JSON.stringify(row.payload) : "–"}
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
