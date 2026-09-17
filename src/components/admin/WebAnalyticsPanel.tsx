"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { analyticsOverviewErrorMessage } from "@/lib/analytics/overviewError";
import styles from "@/components/admin/AdminCmsPanel.module.css";

type Overview = {
  configured: boolean;
  days: number;
  pageViews: number;
  sessions: number;
  visitors: number;
  returningVisitors: number;
  events: Array<{ eventName: string; count: number; sessions: number; visitors: number }>;
  topPaths: Array<{ pathname: string; pageViews: number; sessions: number }>;
};

export function WebAnalyticsPanel({ adminEmail }: { adminEmail: string }) {
  const [data, setData] = useState<Overview | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    void fetch("/api/admin/analytics/overview?days=30", { credentials: "same-origin" })
      .then(async (response) => {
        const json = (await response.json()) as {
          ok?: boolean;
          data?: Overview;
          error?: unknown;
        };
        if (!response.ok || json.ok === false || !json.data) {
          throw new Error(analyticsOverviewErrorMessage(json.error));
        }
        if (!cancelled) setData(json.data);
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Přehled analytiky se nepodařilo načíst.");
        }
      });
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <div className={styles.shell}>
      <aside className={styles.sidebar}>
        <div className={styles.brand}>
          <span>Š</span>
          <div>
            <strong>Šetřík</strong>
            <small>Administrace</small>
          </div>
        </div>
        <nav aria-label="Sekce administrace">
          <Link className={styles.navItem} href="/admin">
            <span>Přehled</span>
            <small>Dashboard</small>
          </Link>
          <span className={styles.navActive}>
            <span>Analytika</span>
            <small>Webová analytika</small>
          </span>
        </nav>
        <div className={styles.account}>
          <small>Přihlášena</small>
          <strong>{adminEmail}</strong>
          <Link href="/">Zobrazit web</Link>
        </div>
      </aside>
      <main className={styles.main}>
        <header className={styles.topbar}>
          <div>
            <p>Pozorovatelnost</p>
            <h1>Webová analytika</h1>
          </div>
        </header>
        {error ? (
          <section className={styles.alert}>
            <strong>Analytiku nelze načíst</strong>
            <p>{error}</p>
          </section>
        ) : null}
        {!data && !error ? <div className={styles.empty}>Načítám přehled…</div> : null}
        {data && !data.configured ? (
          <section className={styles.alert}>
            <strong>Analytika ještě není zapnutá v databázi</strong>
            <p>
              Události se přijímají, ale ukládají se až po nasazení migrace{" "}
              <code>sql/042_web_analytics.sql</code>. Žádná čísla se nevymýšlejí.
            </p>
          </section>
        ) : null}
        {data ? (
          <div className={styles.stack}>
            <section className={styles.metrics}>
              <article className={styles.metric}>
                <span>Zobrazení stránek</span>
                <strong>{data.pageViews}</strong>
                <small>Posledních {data.days} dní</small>
              </article>
              <article className={styles.metric}>
                <span>Relace</span>
                <strong>{data.sessions}</strong>
                <small>Timeout 30 minut</small>
              </article>
              <article className={styles.metric}>
                <span>Návštěvníci</span>
                <strong>{data.visitors}</strong>
                <small>Anonymní first-party ID</small>
              </article>
              <article className={styles.metric}>
                <span>Vracející se</span>
                <strong>{data.returningVisitors}</strong>
                <small>Viděli web dříve</small>
              </article>
            </section>
            <section className={styles.workspace}>
              <div className={styles.sectionHeading}>
                <div>
                  <h2>Nejnavštěvovanější cesty</h2>
                  <p>Pouze události page_view, bez IP a bez user-agenta.</p>
                </div>
              </div>
              {data.topPaths.length ? (
                <div className={styles.historyList}>
                  {data.topPaths.map((row) => (
                    <article key={row.pathname}>
                      <strong>{row.pathname}</strong>
                      <span>
                        {row.pageViews} zobrazení · {row.sessions} relací
                      </span>
                    </article>
                  ))}
                </div>
              ) : (
                <div className={styles.empty}>Pro vybrané období zatím nejsou data.</div>
              )}
            </section>
            <section className={styles.workspace}>
              <div className={styles.sectionHeading}>
                <div>
                  <h2>Události</h2>
                  <p>Allowlist taxonomy, bez Vercel Web Analytics.</p>
                </div>
              </div>
              {data.events.length ? (
                <div className={styles.historyList}>
                  {data.events.map((row) => (
                    <article key={row.eventName}>
                      <strong>{row.eventName}</strong>
                      <span>
                        {row.count} · {row.sessions} relací · {row.visitors} návštěvníků
                      </span>
                    </article>
                  ))}
                </div>
              ) : (
                <div className={styles.empty}>Zatím nedorazila žádná událost.</div>
              )}
            </section>
          </div>
        ) : null}
      </main>
    </div>
  );
}
