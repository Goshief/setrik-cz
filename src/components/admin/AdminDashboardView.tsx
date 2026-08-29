import Link from "next/link";
import type { AdminDashboardMetrics } from "@/lib/admin/dashboardMetrics";
import { AdminEmptyState } from "@/components/admin/ui/AdminFeedback";
import { ExecutiveAnalyticsPanel } from "@/components/admin/analytics/ExecutiveAnalyticsPanel";
import styles from "./ui/adminUi.module.css";

export function AdminDashboardView({ data }: { data: AdminDashboardMetrics }) {
  return (
    <div className={styles.stack}>
      <div className={styles.metrics}>
        {data.kpis.map((kpi) => (
          <article key={kpi.id} className={styles.metric}>
            <span>{kpi.label}</span>
            <strong>
              {kpi.available && kpi.value != null ? kpi.value.toLocaleString("cs-CZ") : "Nedostupné"}
            </strong>
            <small>Zdroj: {kpi.source}</small>
          </article>
        ))}
      </div>

      {data.errors.length > 0 ? (
        <section className={styles.error} role="alert">
          <h2>Chyby načtení</h2>
          {data.errors.map((error) => (
            <p key={error}>{error}</p>
          ))}
        </section>
      ) : null}

      <section className={styles.card} style={{ marginTop: 16, padding: 18 }}>
        <h2 style={{ marginTop: 0 }}>Product analytics</h2>
        <p className={styles.hint}>
          Načítá se progresivně po provozních metrikách. Srovnání používá stejně dlouhé předchozí období.
          {" "}<Link href="/admin/live">Live</Link>
          {" · "}<Link href="/admin/analytics/events">Události</Link>
          {" · "}<Link href="/admin/analytics/funnels">Funnely</Link>
          {" · "}<Link href="/admin/analytics/journeys">Journeys</Link>
          {" · "}<Link href="/admin/analytics/search">Search</Link>
        </p>
        {data.analyticsConfigured ? (
          <ExecutiveAnalyticsPanel />
        ) : (
          <p className={styles.hint}>Analytics not configured yet</p>
        )}
      </section>

      <section className={styles.card} style={{ marginTop: 16, padding: 18 }}>
        <h2 style={{ marginTop: 0 }}>Latest imports</h2>
        <p className={styles.hint}>Zdroj: imports + počty z offers_raw / offers_quarantine</p>
        {data.latestImports.length === 0 ? (
          <AdminEmptyState title="Žádné importy" message="Tabulka imports nevrátila žádné dávky." />
        ) : (
          <ul>
            {data.latestImports.map((item) => (
              <li key={item.id}>
                <Link href="/admin/last-import">{item.id}</Link>
                {" · "}
                {item.created_at}
                {" · raw "}
                {item.insertedRaw}
                {" · karanténa "}
                {item.insertedQuarantine}
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className={styles.card} style={{ marginTop: 16, padding: 18 }}>
        <h2 style={{ marginTop: 0 }}>Recent admin activity</h2>
        <p className={styles.hint}>Zdroj: content_entry_audit</p>
        {data.recentActivity.length === 0 ? (
          <AdminEmptyState title="Žádná aktivita" message="Zatím nejsou dostupné auditované obsahové změny." />
        ) : (
          <ul>
            {data.recentActivity.map((item) => (
              <li key={item.id}>
                <strong>{item.label}</strong> · {item.action} · {item.actor ?? "Systém"} · {item.occurredAt}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
