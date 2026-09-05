import Link from "next/link";
import type { ActiveLeaflet } from "@/lib/activeLeaflet";
import { leafletFileApiPath } from "@/lib/activeLeaflet";
import { leafletExpiryText } from "@/lib/leafletExpiry";
import { leafletIsMarkedNew } from "@/lib/leafletNewness";
import { LeafletPdfViewer } from "./LeafletPdfViewer";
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

        {leaflet.mimeKind === "pdf" || leaflet.mimeKind === "unknown" ? (
          <LeafletPdfViewer
            fileHref={fileHref}
            title={`${leaflet.retailerName} – ${leaflet.title}`}
            fallbackCoverHref={leaflet.coverHref}
          />
        ) : leaflet.coverHref ? (
          <div className={styles.viewerStage}>
            <img
              src={leaflet.coverHref}
              alt={`Leták ${leaflet.retailerName} – ${leaflet.title}`}
              className={styles.cover}
            />
          </div>
        ) : (
          <div className={styles.coverFallback}>{leaflet.retailerName}</div>
        )}
      </section>
    </main>
  );
}
