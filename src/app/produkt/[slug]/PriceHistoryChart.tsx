import type { PriceHistorySnapshot } from "@/lib/offerPriceHistory";
import styles from "./page.module.css";

type Props = {
  snapshots: PriceHistorySnapshot[];
  currentPrice?: number | null;
};

type DailyPoint = {
  date: string;
  price: number;
};

function kc(value: number): string {
  return `${new Intl.NumberFormat("cs-CZ", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value)} Kč`;
}

function dayKey(value: string | null): string | null {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return date.toISOString().slice(0, 10);
}

function buildDailyPoints(snapshots: PriceHistorySnapshot[]): DailyPoint[] {
  const byDay = new Map<string, number>();
  for (const snapshot of snapshots) {
    const date = dayKey(snapshot.capturedAt);
    if (!date || !Number.isFinite(snapshot.trackedPrice) || snapshot.trackedPrice <= 0) continue;
    const previous = byDay.get(date);
    if (previous == null || snapshot.trackedPrice < previous) {
      byDay.set(date, snapshot.trackedPrice);
    }
  }
  return [...byDay.entries()]
    .map(([date, price]) => ({ date, price }))
    .sort((a, b) => a.date.localeCompare(b.date));
}

function formatDate(date: string): string {
  const parsed = new Date(`${date}T12:00:00Z`);
  return new Intl.DateTimeFormat("cs-CZ", { day: "numeric", month: "numeric" }).format(parsed);
}

function minimumWithinDays(points: DailyPoint[], days: number): number | null {
  if (points.length === 0) return null;
  const latestDate = new Date(`${points.at(-1)!.date}T23:59:59Z`);
  const cutoff = new Date(latestDate);
  cutoff.setUTCDate(cutoff.getUTCDate() - (days - 1));
  const prices = points
    .filter((point) => new Date(`${point.date}T12:00:00Z`) >= cutoff)
    .map((point) => point.price);
  return prices.length > 0 ? Math.min(...prices) : null;
}

export function PriceHistoryChart({ snapshots, currentPrice = null }: Props) {
  const points = buildDailyPoints(snapshots);
  if (points.length < 2) {
    return (
      <div className={styles.historyChartEmpty} data-testid="price-history-chart-empty">
        Graf se zobrazí, jakmile budeme mít cenu alespoň ze dvou různých dnů.
      </div>
    );
  }

  const prices = points.map((point) => point.price);
  const minimum = Math.min(...prices);
  const maximum = Math.max(...prices);
  const average = prices.reduce((sum, price) => sum + price, 0) / prices.length;
  const minimum30 = minimumWithinDays(points, 30);
  const minimum90 = minimumWithinDays(points, 90);
  const width = 760;
  const height = 240;
  const padX = 28;
  const padY = 24;
  const span = Math.max(maximum - minimum, 1);
  const xStep = (width - padX * 2) / Math.max(points.length - 1, 1);
  const coords = points.map((point, index) => {
    const x = padX + index * xStep;
    const y = height - padY - ((point.price - minimum) / span) * (height - padY * 2);
    return { ...point, x, y };
  });
  const polyline = coords.map((point) => `${point.x},${point.y}`).join(" ");
  const first = points[0]!;
  const last = points.at(-1)!;

  return (
    <div className={styles.historyChartWrap} data-testid="price-history-chart">
      <div className={styles.historyChartSummary}>
        <div><span>Aktuální</span><strong>{kc(currentPrice ?? last.price)}</strong></div>
        <div><span>Minimum 30 dní</span><strong>{minimum30 != null ? kc(minimum30) : "—"}</strong></div>
        <div><span>Minimum 90 dní</span><strong>{minimum90 != null ? kc(minimum90) : "—"}</strong></div>
        <div><span>Historické minimum</span><strong>{kc(minimum)}</strong></div>
        <div><span>Maximum</span><strong>{kc(maximum)}</strong></div>
        <div><span>Průměr</span><strong>{kc(average)}</strong></div>
      </div>
      <div className={styles.historyChartScroller}>
        <svg
          className={styles.historyChart}
          viewBox={`0 0 ${width} ${height}`}
          role="img"
          aria-label={`Vývoj ceny od ${formatDate(first.date)} do ${formatDate(last.date)}`}
        >
          <line x1={padX} y1={padY} x2={padX} y2={height - padY} className={styles.historyChartAxis} />
          <line x1={padX} y1={height - padY} x2={width - padX} y2={height - padY} className={styles.historyChartAxis} />
          <polyline points={polyline} className={styles.historyChartLine} />
          {coords.map((point) => (
            <g key={point.date}>
              <circle cx={point.x} cy={point.y} r="4" className={styles.historyChartPoint} />
              <title>{`${formatDate(point.date)}: ${kc(point.price)}`}</title>
            </g>
          ))}
          <text x={padX} y={height - 5} className={styles.historyChartLabel}>{formatDate(first.date)}</text>
          <text x={width - padX} y={height - 5} textAnchor="end" className={styles.historyChartLabel}>{formatDate(last.date)}</text>
          <text x={padX + 4} y={padY + 12} className={styles.historyChartLabel}>{kc(maximum)}</text>
          <text x={padX + 4} y={height - padY - 8} className={styles.historyChartLabel}>{kc(minimum)}</text>
        </svg>
      </div>
      <small className={styles.historyChartCaption}>30/90denní minimum se počítá z nejnižší doložené ceny produktu pro každý den historie.</small>
    </div>
  );
}
