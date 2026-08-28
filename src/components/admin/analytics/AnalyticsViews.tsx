import Link from "next/link";
import type { AdminAnalyticsOverview, ComparisonMetric } from "@/lib/admin/analytics/overview";
import type { AdminLiveAnalytics } from "@/lib/admin/analytics/live";
import type { AdminFunnelReport } from "@/lib/admin/analytics/funnels";
import type { EventExplorerResult } from "@/lib/admin/analytics/eventsExplorer";
import type { JourneyExplorerResult } from "@/lib/admin/analytics/journeys";
import type { AdminSearchIntelligence, SearchQueryRow } from "@/lib/admin/analytics/searchIntelligence";
import { AnalyticsRangeToolbar, AnalyticsStatus, formatChange, formatMetric, metricKind } from "./AnalyticsChrome";
import styles from "@/components/admin/ui/adminUi.module.css";

function MetricGrid({ metrics }: { metrics: ComparisonMetric[] }) {
  return (
    <div className={styles.metrics}>
      {metrics.map((metric) => (
        <article key={metric.id} className={styles.metric}>
          <span>{metric.label}</span>
          <strong>{formatMetric(metric.value, metricKind(metric.id))}</strong>
          <small>{formatChange(metric.change)}</small>
        </article>
      ))}
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className={styles.card} style={{ padding: 18 }}>
      <h2 style={{ marginTop: 0 }}>{title}</h2>
      {children}
    </section>
  );
}

export function AnalyticsOverviewView({ data }: { data: AdminAnalyticsOverview }) {
  if (data.status !== "ok") {
    return (
      <div className={styles.stack}>
        <AnalyticsRangeToolbar />
        <AnalyticsStatus status={data.status} error={data.error} />
      </div>
    );
  }
  return (
    <div className={styles.stack}>
      <AnalyticsRangeToolbar />
      <p className={styles.hint}>Období: {data.rangeLabel}. Zdroj: analytics_events / analytics_sessions.</p>
      <Section title="Traffic"><MetricGrid metrics={data.traffic} /></Section>
      <Section title="Engagement"><MetricGrid metrics={data.engagement} /></Section>
      <Section title="Conversion"><MetricGrid metrics={data.conversion} /></Section>
      <Section title="Search"><MetricGrid metrics={data.search} /></Section>
      <Section title="Top search queries">
        {data.topQueries.length ? (
          <ol>
            {data.topQueries.map((row) => <li key={row.query}>{row.query} — {row.searches}</li>)}
          </ol>
        ) : <p className={styles.hint}>V období nejsou žádné hledané dotazy.</p>}
      </Section>
    </div>
  );
}

export function LiveAnalyticsView({ data }: { data: AdminLiveAnalytics }) {
  if (data.status !== "ok") return <AnalyticsStatus status={data.status} error={data.error} />;
  return (
    <div className={styles.stack}>
      <p className={styles.hint}>
        Posledních {data.activeWindowSeconds / 60} minut. Ručně obnovte stránku; automatické pollingové dotazy nejsou v první verzi zapnuté.
      </p>
      <div className={styles.metrics}>
        <article className={styles.metric}>
          <span>Aktivní relace</span><strong>{data.activeSessions}</strong>
          <small>unikátní session_id s událostí v okně</small>
        </article>
      </div>
      <Section title="Aktuální stránky">
        <SimpleRows rows={data.currentPages.map((row) => [row.pathname, row.sessions])} />
      </Section>
      <Section title="Poslední události">
        <SimpleRows rows={data.recentEvents.map((row) => [row.occurredAt, row.eventName, row.pathname ?? "—"])} />
      </Section>
      <Section title="Top stores">
        <SimpleRows rows={data.topStores.map((row) => [row.storeId, row.events])} />
      </Section>
    </div>
  );
}

function SimpleRows({ rows }: { rows: (string | number)[][] }) {
  if (!rows.length) return <p className={styles.hint}>Žádná data.</p>;
  return (
    <ul>
      {rows.map((row, index) => <li key={`${row.join("-")}-${index}`}>{row.join(" · ")}</li>)}
    </ul>
  );
}

export function FunnelView({ data }: { data: AdminFunnelReport }) {
  if (data.status !== "ok") {
    return <div className={styles.stack}><AnalyticsRangeToolbar /><AnalyticsStatus status={data.status} error={data.error} /></div>;
  }
  return (
    <div className={styles.stack}>
      <AnalyticsRangeToolbar
        extra={
          <form method="get">
            <select className={styles.select} name="funnel" defaultValue={data.funnelId}>
              {data.available.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
            </select>{" "}
            <button className={styles.pageBtn} type="submit">Zobrazit</button>
          </form>
        }
      />
      <Section title={data.name}>
        <p className={styles.hint}>{data.description}</p>
        <div className={styles.metrics}>
          {data.result.steps.map((step) => (
            <article className={styles.metric} key={step.eventName}>
              <span>{step.eventName}</span><strong>{step.entered}</strong>
              <small>konverze z předchozího kroku {formatMetric(step.conversionFromPrevious, "percent")}</small>
            </article>
          ))}
        </div>
      </Section>
      <Section title="Exit pages"><SimpleRows rows={data.exitPages.map((row) => [row.pathname, row.sessions])} /></Section>
    </div>
  );
}

export function EventsView({
  data,
  query,
}: {
  data: EventExplorerResult;
  query: URLSearchParams;
}) {
  const exportHref = `/api/admin/analytics/events/export?${query.toString()}`;
  return (
    <div className={styles.stack}>
      <AnalyticsRangeToolbar extra={<Link className={styles.linkBtn} href={exportHref}>Export CSV</Link>} />
      <form className={styles.toolbar} method="get">
        <input className={styles.search} name="event" defaultValue={query.get("event") ?? ""} placeholder="event_name" />
        <input className={styles.search} name="q" defaultValue={query.get("q") ?? ""} placeholder="search query" />
        <button className={styles.pageBtn} type="submit">Filtrovat</button>
      </form>
      {data.status !== "ok" ? <AnalyticsStatus status={data.status} error={data.error} /> : (
        <>
          <div className={styles.tableWrap}>
            <table className={styles.table}><thead><tr>
              <th>Čas</th><th>Událost</th><th>Stránka</th><th>Session</th><th>Entity</th>
            </tr></thead><tbody>
              {data.rows.map((row) => <tr key={row.id}>
                <td>{row.occurredAt}</td><td>{row.eventName}</td><td>{row.pathname ?? "—"}</td>
                <td>{row.sessionId}</td><td>{row.offerId ?? row.entityId ?? "—"}</td>
              </tr>)}
            </tbody></table>
          </div>
          <Pagination page={data.page} pageSize={data.pageSize} total={data.total} query={query} />
        </>
      )}
    </div>
  );
}

export function JourneysView({ data, query }: { data: JourneyExplorerResult; query: URLSearchParams }) {
  return (
    <div className={styles.stack}>
      <AnalyticsRangeToolbar />
      {data.status !== "ok" ? <AnalyticsStatus status={data.status} error={data.error} /> : (
        <>
          {data.rows.map((row) => (
            <Section key={row.sessionId} title={row.sessionId}>
              <p className={styles.hint}>
                {row.startedAt} · {row.eventCount} událostí · {row.authenticatedUserId ? "přihlášený" : "anonymní"}
              </p>
              <SimpleRows rows={row.events.map((event) => [event.occurredAt, event.eventName, event.pathname ?? "—"])} />
            </Section>
          ))}
          <Pagination page={data.page} pageSize={data.pageSize} total={data.total} query={query} />
        </>
      )}
    </div>
  );
}

function QueryList({ title, rows }: { title: string; rows: SearchQueryRow[] }) {
  return (
    <Section title={title}>
      {rows.length ? <ul>{rows.map((row) => (
        <li key={row.query}>
          <Link href={`/admin/analytics/search?query=${encodeURIComponent(row.query)}`}>{row.query}</Link>
          {" · "}{row.searchCount} hledání · CTR {formatMetric(row.ctr, "percent")}
        </li>
      ))}</ul> : <p className={styles.hint}>Žádná data.</p>}
    </Section>
  );
}

export function SearchAnalyticsView({ data }: { data: AdminSearchIntelligence }) {
  if (data.status !== "ok") {
    return <div className={styles.stack}><AnalyticsRangeToolbar /><AnalyticsStatus status={data.status} error={data.error} /></div>;
  }
  return (
    <div className={styles.stack}>
      <AnalyticsRangeToolbar />
      <div className={styles.metrics}>
        <article className={styles.metric}><span>Hledání</span><strong>{data.totals.searches}</strong></article>
        <article className={styles.metric}><span>Nulové výsledky</span><strong>{formatMetric(data.totals.zeroResultRate, "percent")}</strong></article>
        <article className={styles.metric}><span>Search → click</span><strong>{formatMetric(data.totals.searchToClick, "percent")}</strong></article>
      </div>
      <QueryList title="Top queries" rows={data.topQueries} />
      <QueryList title="Trending" rows={data.trending} />
      <QueryList title="No results" rows={data.noResults} />
      <QueryList title="Low CTR" rows={data.lowCtr} />
      {data.selected ? (
        <Section title={`Detail: ${data.selected.query}`}>
          <SimpleRows rows={data.selected.topOffers.map((row) => [`offer ${row.offerId}`, row.clicks])} />
        </Section>
      ) : null}
    </div>
  );
}

function Pagination({
  page,
  pageSize,
  total,
  query,
}: {
  page: number;
  pageSize: number;
  total: number;
  query: URLSearchParams;
}) {
  const pages = Math.max(1, Math.ceil(total / pageSize));
  const href = (nextPage: number) => {
    const params = new URLSearchParams(query);
    params.set("page", String(nextPage));
    return `?${params.toString()}`;
  };
  return (
    <div className={styles.pagination}>
      <span>Strana {page} z {pages} · {total} záznamů</span>
      <div className={styles.rowActions}>
        {page > 1 ? <Link className={styles.linkBtn} href={href(page - 1)}>Předchozí</Link> : null}
        {page < pages ? <Link className={styles.linkBtn} href={href(page + 1)}>Další</Link> : null}
      </div>
    </div>
  );
}
