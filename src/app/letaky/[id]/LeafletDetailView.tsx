import Link from "next/link";
import type { ActiveLeaflet } from "@/lib/activeLeaflet";
import { LEAFLET_CATALOG_PATH } from "@/lib/activeLeaflet";
import { LeafletViewer } from "./LeafletViewer";
import styles from "./page.module.css";

export function LeafletDetailView({
  leaflet,
  offers,
}: {
  leaflet: ActiveLeaflet;
  offers: Array<{ id: string; name: string; href: string; storeName: string }>;
}) {
  return (
    <div className={styles.page} data-testid="leaflet-detail-page" data-leaflet-id={leaflet.id}>
      <nav className={styles.breadcrumb} aria-label="Drobečková navigace">
        <Link href="/">Domů</Link>
        <span>›</span>
        <Link href={LEAFLET_CATALOG_PATH}>Letáky</Link>
        <span>›</span>
        <span aria-current="page">{leaflet.retailerName}</span>
      </nav>

      <header className={styles.hero}>
        <p className={styles.eyebrow}>Akční leták</p>
        <h1>{leaflet.title}</h1>
        <div className={styles.meta}>
          <span>
            Obchod: <strong>{leaflet.retailerName}</strong>
          </span>
          <span>Platnost {leaflet.validLabel}</span>
          <Link href={`/obchody/${encodeURIComponent(leaflet.retailerId)}`}>
            Stránka obchodu
          </Link>
        </div>
      </header>

      <LeafletViewer leaflet={leaflet} />

      {leaflet.sourceUrl ? (
        <p className={styles.source}>
          <a href={leaflet.sourceUrl} target="_blank" rel="noopener noreferrer">
            Otevřít původní zdroj
          </a>
        </p>
      ) : null}

      {offers.length > 0 ? (
        <section className={styles.offers} aria-labelledby="leaflet-offers-heading">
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
      ) : (
        <section
          className={styles.offers}
          aria-labelledby="leaflet-offers-heading"
          data-testid="leaflet-offers-ready"
        >
          <h2 id="leaflet-offers-heading" className={styles.visuallyHidden}>
            Akce z tohoto letáku
          </h2>
        </section>
      )}
    </div>
  );
}
