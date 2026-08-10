import Link from "next/link";
import { requireAdminPage } from "@/lib/admin-guard";
import { getRecentImportsWithCounts } from "@/lib/importHistory";
import styles from "./page.module.css";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Poslední importy (admin) | Šetřík",
  description: "Přehled dávek imports + počty raw / karanténa",
};

export default async function LastImportAdminPage() {
  const { supabase } = await requireAdminPage("/admin/last-import");

  let rows: Awaited<ReturnType<typeof getRecentImportsWithCounts>> = [];
  let error: string | null = null;

  try {
    rows = await getRecentImportsWithCounts(15, supabase);
  } catch (e) {
    error = e instanceof Error ? e.message : String(e);
  }

  return (
    <div className={styles.page}>
      <div className={styles.container}>
        <header className={styles.header}>
          <span className={styles.badge}>admin</span>
          <h1 className={styles.title}>Poslední importy</h1>
          <p className={styles.subtitle}>
            Tabulka <code>imports</code> + počty podle{" "}
            <code>offers_raw.import_id</code> a{" "}
            <code>offers_quarantine.import_id</code>.
          </p>
          <nav className={styles.nav}>
            <Link href="/" className={styles.back}>
              ← Zpět na nabídky
            </Link>
            <Link href="/admin">Přehled nástrojů</Link>
            <Link href="/admin/duplicate-report">Duplicate report</Link>
            <Link href="/admin/duplicate-between-imports">
              Duplicity mezi importy
            </Link>
            <Link href="/api/import/last">JSON API</Link>
          </nav>
        </header>

        {error ? (
          <div className={styles.error}>
            <strong>Chyba dotazu:</strong> {error}
            <br />
            <span style={{ fontSize: 13 }}>
              Zkontroluj migraci <code>sql/033_admin_access.sql</code> a že jsi
              svůj účet vložil do <code>public.admin_users</code>.
            </span>
          </div>
        ) : (
          <div className={styles.tableWrap}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th>id</th>
                  <th>created_at</th>
                  <th>source</th>
                  <th>Meta / poznámka</th>
                  <th className={styles.num}>offers_raw</th>
                  <th className={styles.num}>karanténa</th>
                </tr>
              </thead>
              <tbody>
                {rows.length === 0 ? (
                  <tr>
                    <td colSpan={6} style={{ color: "#6b7280" }}>
                      Žádné řádky v <code>imports</code>.
                    </td>
                  </tr>
                ) : (
                  rows.map((r) => (
                    <tr key={r.id}>
                      <td>{r.id}</td>
                      <td>
                        <code style={{ fontSize: 12 }}>
                          {r.created_at || "–"}
                        </code>
                      </td>
                      <td>{r.source ?? "–"}</td>
                      <td className={styles.meta}>
                        {r.meta && Object.keys(r.meta).length > 0
                          ? JSON.stringify(r.meta, null, 0)
                          : "–"}
                      </td>
                      <td className={styles.num}>{r.insertedRaw}</td>
                      <td className={styles.num}>{r.insertedQuarantine}</td>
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
 
