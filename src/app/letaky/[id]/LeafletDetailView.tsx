import Link from "next/link";
import type { ActiveLeaflet } from "@/lib/activeLeaflet";
import { LEAFLET_CATALOG_PATH } from "@/lib/activeLeaflet";
import { LeafletViewer } from "./LeafletViewer";
import styles from "./page.module.css";

function pageCountLabel(pageCount: number | null): string | null {
  if (!pageCount || pageCount < 1) return null;
  if (pageCount === 1) return "1 strana";
  if (pageCount < 5) return `${pageCount} strany`;
  return `${pageCount} stran`;
}

export function LeafletDetailView({
  leaflet,
  offers,
}: {
  leaflet: ActiveLeaflet;
  offers: Array<{ id: string; name: string; href: string; storeName: string }>;
}) {
  const pagesLabel = pageCountLabel(leaflet.pageCount);

  return (
    <div className={styles.page} data-testid="leaflet-detail-page" data-leaflet-id={leaflet.id}>
      <nav className={styles.breadcrumb} aria-label="Drobečková navigace">
        <Link href="/">Domů</Link>
        <span>›</span>
        <Link href={LEAFLET_CATALOG_PATH} data-testid="leaflet-back-link">
          Letáky
        </Link>
        <span>›</span>
        <span aria-current="page">{leaflet.retailerName}</span>
      </nav>

      <p className={styles.backRow}>
        <Link href={LEAFLET_CATALOG_PATH} className={styles.back}>
          ← Zpět na letáky
        </Link>
      </p>

      <article className={styles.card} data-testid="leaflet-detail-card">
        <header className={styles.hero}>
          <p className={styles.eyebrow}>{leaflet.retailerName}</p>
          <h1>{leaflet.title}</h1>
          <div className={styles.meta}>
            <span>
              Obchod: <strong>{leaflet.retailerName}</strong>
            </span>
            <span>Platnost {leaflet.validLabel}</span>
            {pagesLabel ? <span>Počet stran: {pagesLabel}</span> : null}
            <Link href={`/obchody/${encodeURIComponent(leaflet.retailerId)}`}>
              Stránka obchodu
            </Link>
          </div>
        </header>

        <LeafletViewer leaflet={leaflet} />

        {leaflet.sourceUrl ? (
          <p className={styles.source}>
            <a
              href={leaflet.sourceUrl}
              target="_blank"
              rel="noopener noreferrer"
              data-testid="leaflet-source-link"
            >
              Otevřít originál
            </a>
          </p>
        ) : null}
      </article>

      {offers.length > 0 ? (
        <section
          className={styles.offers}
          aria-labelledby="leaflet-offers-heading"
          data-testid="leaflet-offers"
        >
          <h2 id="leaflet-offers-heading">Akce z tohoto letáku</h2>
          <ul>
            {offers.map((offer) => (
              <li key={offer.id}>
                <Link href={offer.href}>{offer.name}</Link>
                <span> · {offer.storeName}</span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}
