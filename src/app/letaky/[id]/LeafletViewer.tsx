"use client";

import { useMemo, useState } from "react";
import type { ActiveLeaflet } from "@/lib/activeLeaflet";
import { leafletFileApiPath } from "@/lib/activeLeaflet";
import styles from "./page.module.css";

export function LeafletViewer({ leaflet }: { leaflet: ActiveLeaflet }) {
  const pageCount = leaflet.pageCount && leaflet.pageCount > 1 ? leaflet.pageCount : 1;
  const [page, setPage] = useState(1);
  const fileSrc = useMemo(() => {
    const base = leafletFileApiPath(leaflet.id);
    return leaflet.mimeKind === "pdf" && pageCount > 1 ? `${base}#page=${page}` : base;
  }, [leaflet.id, leaflet.mimeKind, page, pageCount]);

  if (!leaflet.hasStoredDocument && !leaflet.sourceUrl) {
    return (
      <div className={styles.missing} data-testid="leaflet-viewer-missing">
        <p>K tomuto letáku zatím nemáme uložený dokument v úložišti Šetříku.</p>
      </div>
    );
  }

  if (!leaflet.hasStoredDocument && leaflet.sourceUrl) {
    return (
      <div className={styles.missing} data-testid="leaflet-viewer-external-only">
        <p>Dokument není uložený v Šetříku. Můžete otevřít původní zdroj obchodu.</p>
      </div>
    );
  }

  return (
    <div className={styles.viewer} data-testid="leaflet-viewer">
      <div className={styles.toolbar}>
        {leaflet.mimeKind === "pdf" && pageCount > 1 ? (
          <div className={styles.pager}>
            <button type="button" disabled={page <= 1} onClick={() => setPage((value) => Math.max(1, value - 1))}>
              ←
            </button>
            <span>
              Strana {page} / {pageCount}
            </span>
            <button
              type="button"
              disabled={page >= pageCount}
              onClick={() => setPage((value) => Math.min(pageCount, value + 1))}
            >
              →
            </button>
          </div>
        ) : (
          <span>Dokument letáku</span>
        )}
      </div>
      {leaflet.mimeKind === "image" ? (
        <img
          key={fileSrc}
          src={leafletFileApiPath(leaflet.id)}
          alt={leaflet.title}
          className={styles.imageFrame}
        />
      ) : (
        <iframe
          key={fileSrc}
          src={fileSrc}
          title={leaflet.title}
          className={styles.frame}
          referrerPolicy="no-referrer"
        />
      )}
    </div>
  );
}
