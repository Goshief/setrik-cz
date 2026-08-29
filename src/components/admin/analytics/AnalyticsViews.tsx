import Link from "next/link";
import type { AdminAnalyticsOverview, ComparisonMetric } from "@/lib/admin/analytics/overview";
import type { AdminLiveAnalytics } from "@/lib/admin/analytics/live";
import type { AdminFunnelReport } from "@/lib/admin/analytics/funnels";
import type { EventExplorerResult } from "@/lib/admin/analytics/eventsExplorer";
import type { JourneyExplorerResult } from "@/lib/admin/analytics/journeys";
import type { AdminSearchIntelligence, SearchQueryRow } from "@/lib/admin/analytics/searchIntelligence";
import { AnalyticsRangeToolbar, AnalyticsStatus, formatChange, formatMetric, metricKind } from "./AnalyticsChrome";
import { LiveAutoRefresh } from "./LiveAutoRefresh";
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
      <LiveAutoRefresh seconds={data.pollSeconds} />
      <p className={styles.hint}>
        Posledních {data.activeWindowSeconds / 60} minut. Polling každých {data.pollSeconds} sekund (pozastavený na skryté kartě).
        {data.sampledBreakdowns ? " Seznamy a top breakdowny jsou vzorek posledních 400 událostí; počet aktivních relací je úplný." : ""}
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
      <Section title="Aktuální hledání">
        <SimpleRows rows={data.recentSearches.map((row) => [row.occurredAt, row.searchQuery ?? "—", row.pathname ?? "—"])} />
      </Section>
      <Section title="Aktivita nabídek">
        <SimpleRows rows={data.recentOfferActivity.map((row) => [row.occurredAt, row.eventName, row.offerId ?? "—"])} />
      </Section>
      <Section title="Přidání do seznamu">
        <SimpleRows rows={data.recentAddToList.map((row) => [row.occurredAt, row.offerId ?? "—", row.storeId ?? "—"])} />
      </Section>
      <Section title="Top stores">
        <SimpleRows rows={data.topStores.map((row) => [row.storeId, row.events])} />
      </Section>
      <Section title="Top categories">
        <SimpleRows rows={data.topCategories.map((row) => [row.category, row.events])} />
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

export function FunnelView({ data, query }: { data: AdminFunnelReport; query: URLSearchParams }) {
  if (data.status === "not_configured" || data.status === "error") {
    return <div className={styles.stack}><AnalyticsRangeToolbar /><AnalyticsStatus status={data.status} error={data.error} /></div>;
  }
  return (
    <div className={styles.stack}>
      <AnalyticsRangeToolbar
        extra={
          <form method="get" className={styles.toolbar}>
            {["preset", "from", "to"].map((key) => query.get(key) ? (
              <input key={key} type="hidden" name={key} value={query.get(key) ?? ""} />
            ) : null)}
            <select className={styles.select} name="funnel" defaultValue={data.funnelId}>
              {data.available.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
            </select>
            <input className={styles.search} name="store" defaultValue={query.get("store") ?? ""} placeholder="Store ID" />
            <select className={styles.select} name="device" defaultValue={query.get("device") ?? ""}>
              <option value="">Všechna zařízení</option><option value="desktop">Desktop</option>
              <option value="mobile">Mobile</option><option value="tablet">Tablet</option>
            </select>
            <input className={styles.search} name="source" defaultValue={query.get("source") ?? ""} placeholder="UTM source" />
            <input className={styles.search} name="medium" defaultValue={query.get("medium") ?? ""} placeholder="UTM medium" />
            <select className={styles.select} name="visitor" defaultValue={query.get("visitor") ?? ""}>
              <option value="">Noví i vracející</option><option value="new">Noví</option>
              <option value="returning">Vracející se</option>
            </select>
            <button className={styles.pageBtn} type="submit">Zobrazit</button>
          </form>
        }
      />
      {data.status === "empty" ? <AnalyticsStatus status="empty" error={null} /> : null}
      {data.breakdownsSampled ? (
        <p className={styles.hint}>Breakdowny překročily bezpečný limit 5 000 událostí a jsou zobrazené jako vzorek; hlavní kroky funnelu zůstávají úplné RPC součty.</p>
      ) : null}
      <Section title={data.name}>
        <p className={styles.hint}>{data.description}</p>
        <div className={styles.metrics}>
          {data.result.steps.map((step) => (
            <article className={styles.metric} key={step.eventName}>
              <span>{step.eventName}</span><strong>{step.entered}</strong>
              <small>
                pokračovalo {step.continued} · odešlo {step.exited} · konverze {formatMetric(step.conversionFromPrevious, "percent")} · propad {formatMetric(step.dropRate, "percent")}
              </small>
            </article>
          ))}
        </div>
        <p><strong>Celková konverze:</strong> {formatMetric(data.result.overallConversion, "percent")}</p>
      </Section>
      <Section title="Exit pages"><SimpleRows rows={data.exitPages.map((row) => [row.pathname, row.sessions])} /></Section>
      {Object.entries(data.breakdowns).map(([dimension, rows]) => (
        <Section key={dimension} title={`Breakdown: ${dimension}`}>
          <SimpleRows rows={rows.map((row) => [row.label, row.sessions])} />
        </Section>
      ))}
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
        <input className={styles.search} name="pathname" defaultValue={query.get("pathname") ?? ""} placeholder="pathname" />
        <input className={styles.search} name="session" defaultValue={query.get("session") ?? ""} placeholder="session_id" />
        <select className={styles.select} name="auth" defaultValue={query.get("auth") ?? ""}>
          <option value="">Všichni uživatelé</option><option value="anonymous">Anonymní</option>
          <option value="authenticated">Přihlášení</option>
        </select>
        <input className={styles.search} name="store" defaultValue={query.get("store") ?? ""} placeholder="store_id" />
        <input className={styles.search} name="category" defaultValue={query.get("category") ?? ""} placeholder="category" />
        <input className={styles.search} name="offer" defaultValue={query.get("offer") ?? ""} placeholder="offer_id" />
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
                <td>{row.occurredAt}</td><td><Link href={`?${eventDetailQuery(query, row.id)}`}>{row.eventName}</Link></td><td>{row.pathname ?? "—"}</td>
                <td>{row.sessionId}</td><td>{row.offerId ?? row.entityId ?? "—"}</td>
              </tr>)}
            </tbody></table>
          </div>
          <Pagination page={data.page} pageSize={data.pageSize} total={data.total} query={query} />
          <EventDetail row={data.rows.find((row) => row.id === query.get("eventId")) ?? null} query={query} />
        </>
      )}
    </div>
  );
}

export function JourneysView({ data, query }: { data: JourneyExplorerResult; query: URLSearchParams }) {
  return (
    <div className={styles.stack}>
      <AnalyticsRangeToolbar />
      <form className={styles.toolbar} method="get">
        <input className={styles.search} name="session" defaultValue={query.get("session") ?? ""} placeholder="session_id" />
        <input className={styles.search} name="event" defaultValue={query.get("event") ?? ""} placeholder="event_name" />
        <select className={styles.select} name="auth" defaultValue={query.get("auth") ?? ""}>
          <option value="">Všechny relace</option><option value="anonymous">Anonymní</option>
          <option value="authenticated">Přihlášené</option>
        </select>
        <select className={styles.select} name="outcome" defaultValue={query.get("outcome") ?? ""}>
          <option value="">Všechny výsledky</option><option value="searched">Hledal</option>
          <option value="offerClicked">Klikl nabídku</option><option value="addedToList">Přidal do seznamu</option>
          <option value="planCreated">Vytvořil plán</option><option value="registered">Registroval se</option>
        </select>
        <button className={styles.pageBtn} type="submit">Filtrovat</button>
      </form>
      {data.status !== "ok" ? <AnalyticsStatus status={data.status} error={data.error} /> : (
        <>
          {data.rows.map((row) => (
            <Section key={row.sessionId} title={`Relace ${maskIdentifier(row.sessionId)}`}>
              <p className={styles.hint}>
                {row.startedAt} · {formatDuration(row.durationMs)} · {row.eventCount} událostí · {row.authenticatedUserId ? "přihlášený" : "anonymní"}
              </p>
              <p className={styles.hint}>
                landing {row.landingPathname ?? "—"} · poslední {row.lastPathname ?? "—"} · source/medium {row.source ?? "direct"}/{row.medium ?? "—"}
              </p>
              <p className={styles.hint}>Konverze: {Object.entries(row.flags).filter(([, enabled]) => enabled).map(([name]) => name).join(", ") || "žádná"}</p>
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
        <article className={styles.metric}><span>Search → add-to-list</span><strong>{formatMetric(data.totals.searchToAdd, "percent")}</strong></article>
      </div>
      <QueryList title="Top queries" rows={data.topQueries} />
      <QueryList title="Trending" rows={data.trending} />
      <QueryList title="No results" rows={data.noResults} />
      <QueryList title="High CTR" rows={data.highCtr} />
      <QueryList title="Low CTR" rows={data.lowCtr} />
      {data.selected ? (
        <Section title={`Detail: ${data.selected.query}`}>
          <p>CTR {formatMetric(data.selected.ctr, "percent")} · add-to-list {formatMetric(data.selected.addToListRate, "percent")}</p>
          {data.selected.sampled ? (
            <p className={styles.hint}>Detail překročil bezpečný limit 1 000 záznamů; breakdowny níže jsou označený vzorek, nikoli úplné součty.</p>
          ) : null}
          <h3>Distribuce počtu výsledků</h3>
          <SimpleRows rows={data.selected.resultCountDistribution.map((row) => [row.resultCount, row.searches])} />
          <h3>Top offers</h3>
          <SimpleRows rows={data.selected.topOffers.map((row) => [`offer ${row.offerId}`, row.clicks])} />
          <h3>Top stores</h3>
          <SimpleRows rows={data.selected.topStores.map((row) => [`store ${row.storeId}`, row.clicks])} />
        </Section>
      ) : null}
    </div>
  );
}

function eventDetailQuery(query: URLSearchParams, id: string): string {
  const next = new URLSearchParams(query);
  next.set("eventId", id);
  return next.toString();
}

function EventDetail({ row, query }: { row: EventExplorerResult["rows"][number] | null; query: URLSearchParams }) {
  if (!row) return null;
  const close = new URLSearchParams(query);
  close.delete("eventId");
  return (
    <Section title={`Detail události: ${row.eventName}`}>
      <p>{row.occurredAt} · {row.pathname ?? "—"} · session {row.sessionId}</p>
      <p>offer {row.offerId ?? "—"} · store {row.storeId ?? "—"} · category {row.category ?? "—"} · query {row.searchQuery ?? "—"}</p>
      <pre>{JSON.stringify(row.properties, null, 2)}</pre>
      <Link className={styles.linkBtn} href={`?${close.toString()}`}>Zavřít detail</Link>
    </Section>
  );
}

function formatDuration(value: number | null): string {
  if (value == null) return "délka neznámá";
  const seconds = Math.round(value / 1000);
  return `${Math.floor(seconds / 60)} min ${seconds % 60} s`;
}

function maskIdentifier(value: string): string {
  return value.length <= 8 ? "••••" : `${value.slice(0, 4)}…${value.slice(-4)}`;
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
