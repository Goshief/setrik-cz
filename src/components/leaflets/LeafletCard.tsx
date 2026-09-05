import Link from "next/link";
import type { ActiveLeaflet } from "@/lib/activeLeaflet";
import { leafletExpiryText } from "@/lib/leafletExpiry";
import { leafletIsMarkedNew } from "@/lib/leafletNewness";
import styles from "./LeafletCard.module.css";

type LeafletCardVariant = "home" | "catalog";

type Props = {
  leaflet: ActiveLeaflet;
  variant?: LeafletCardVariant;
  showPageCount?: boolean;
};

export function LeafletCard({
  leaflet,
  variant = "catalog",
  showPageCount = variant === "catalog",
}: Props) {
  const className = `${styles.card} ${variant === "home" ? styles.home : styles.catalog}`;
  const isNew = leafletIsMarkedNew(leaflet);
  const expiryText = leafletExpiryText(leaflet);

  return (
    <Link
      href={leaflet.href}
      className={className}
      data-leaflet-card="true"
      data-leaflet-id={leaflet.id}
      data-leaflet-retailer={leaflet.retailerId}
      data-leaflet-new={isNew ? "true" : "false"}
      data-leaflet-expiry={expiryText ?? undefined}
    >
      <div className={styles.coverWrap}>
        {isNew ? <span className={styles.newBadge}>Nový</span> : null}
        {leaflet.coverHref ? (
          <img
            src={leaflet.coverHref}
            alt={`${leaflet.retailerName} – ${leaflet.title}`}
            className={styles.cover}
            loading="lazy"
          />
        ) : (
          <span className={styles.coverFallback}>{leaflet.retailerName}</span>
        )}
      </div>

      <div className={styles.body}>
        <strong className={styles.retailer}>{leaflet.retailerName}</strong>
        <span className={styles.title}>{leaflet.title}</span>
        <span className={styles.validity}>Platí {leaflet.validLabel}</span>
        {expiryText ? <strong className={styles.expiry}>{expiryText}</strong> : null}
        {showPageCount && leaflet.pageCount ? (
          <span className={styles.pages}>{leaflet.pageCount} stran</span>
        ) : null}
      </div>
    </Link>
  );
}
