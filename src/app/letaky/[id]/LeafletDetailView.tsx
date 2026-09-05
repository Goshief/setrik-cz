import Link from "next/link";
import type { ActiveLeaflet } from "@/lib/activeLeaflet";
import { leafletFileApiPath } from "@/lib/activeLeaflet";
import { leafletExpiryText } from "@/lib/leafletExpiry";
import { leafletIsMarkedNew } from "@/lib/leafletNewness";
import styles from "./page.module.css";

export function LeafletDetailView({ leaflet }: { leaflet: ActiveLeaflet }) {
  const fileHref = leafletFileApiPath(leaflet.id);
  const expiryLabel = leafletExpiryText(leaflet);
  const isNew = leafletIsMarkedNew(leaflet);

  return (
    <main className={styles.page} data-testid="leaflet-detail-page" data-leaflet-id={leaflet.id}>
      <nav className={styles.breadcrumb} aria-label="Drobečková navigace">
        <Link href="/letaky">Letáky</Link>
        <span aria-hidden="true">/</span>
        <span>{leaflet.retailerName}</span>
      </nav>

      <header className={styles.header}>
        <div>
          <div className={styles.badges}>
            {isNew ? <span className={styles.newBadge}>Nový</span> : null}
            {expiryLabel ? <span className={styles.expiryBadge}>{expiryLabel}</span> : null}
          </div>
          <p className={styles.retailer}>{leaflet.retailerName}</p>
          <h1>{leaflet.title}</h1>
          <p className={styles.validity}>Platí {leaflet.validLabel}</p>
          {leaflet.pageCount ? <p className={styles.pages}>{leaflet.pageCount} stran</p> : null}
        </div>
      </header>

      <section
        className={styles.viewerShell}
        aria-labelledby="leaflet-viewer-heading"
        data-leaflet-viewer-shell="true"
        data-leaflet-file-href={fileHref}
        data-leaflet-mime={leaflet.mimeKind}
      >
        <div className={styles.viewerHeading}>
          <div>
            <p className={styles.viewerEyebrow}>Celý aktuální leták</p>
            <h2 id="leaflet-viewer-heading">Prohlížení letáku</h2>
          </div>
        </div>

        <div className={styles.viewerStage}>
          {leaflet.coverHref ? (
            <img
              src={leaflet.coverHref}
              alt={`První strana letáku ${leaflet.retailerName} – ${leaflet.title}`}
              className={styles.cover}
            />
          ) : (
            <div className={styles.coverFallback}>{leaflet.retailerName}</div>
          )}
        </div>
      </section>
    </main>
  );
}
