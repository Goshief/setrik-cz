"use client";

import { useCallback, useMemo, useRef, useState, type TouchEvent } from "react";
import type { ActiveLeaflet } from "@/lib/activeLeaflet";
import { leafletFileApiPath } from "@/lib/activeLeaflet";
import styles from "./page.module.css";

const SWIPE_THRESHOLD_PX = 48;

export function leafletPageCounter(page: number, total: number): string {
  return `${page} / ${total}`;
}

export function LeafletViewer({ leaflet }: { leaflet: ActiveLeaflet }) {
  const reportedPages = leaflet.pageCount && leaflet.pageCount > 0 ? leaflet.pageCount : 1;
  const canPage = leaflet.mimeKind === "pdf";
  const pageCount = canPage ? reportedPages : 1;
  const [page, setPage] = useState(1);
  const touchStartX = useRef<number | null>(null);

  const goTo = useCallback(
    (next: number) => {
      setPage((current) => {
        const clamped = Math.min(pageCount, Math.max(1, next));
        return clamped === current ? current : clamped;
      });
    },
    [pageCount],
  );

  const fileSrc = useMemo(() => {
    const base = leafletFileApiPath(leaflet.id);
    return canPage && pageCount > 1 ? `${base}#page=${page}` : base;
  }, [canPage, leaflet.id, page, pageCount]);

  function onTouchStart(event: TouchEvent<HTMLDivElement>) {
    if (!canPage || pageCount <= 1) return;
    touchStartX.current = event.changedTouches[0]?.clientX ?? null;
  }

  function onTouchEnd(event: TouchEvent<HTMLDivElement>) {
    if (!canPage || pageCount <= 1) return;
    const startX = touchStartX.current;
    touchStartX.current = null;
    const endX = event.changedTouches[0]?.clientX;
    if (startX == null || endX == null) return;
    const delta = endX - startX;
    if (Math.abs(delta) < SWIPE_THRESHOLD_PX) return;
    goTo(page + (delta < 0 ? 1 : -1));
  }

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
        <p>Dokument není uložený v Šetříku. Originál obchodu můžete otevřít jako sekundární akci níže.</p>
      </div>
    );
  }

  return (
    <div
      className={styles.viewer}
      data-testid="leaflet-viewer"
      onTouchStart={onTouchStart}
      onTouchEnd={onTouchEnd}
    >
      <div className={styles.toolbar}>
        {canPage ? (
          <div className={styles.pager} data-testid="leaflet-pager">
            <button
              type="button"
              data-testid="leaflet-prev-page"
              aria-label="Předchozí stránka"
              disabled={page <= 1}
              onClick={() => goTo(page - 1)}
            >
              Předchozí
            </button>
            <span data-testid="leaflet-page-counter" aria-live="polite">
              {leafletPageCounter(page, pageCount)}
            </span>
            <button
              type="button"
              data-testid="leaflet-next-page"
              aria-label="Další stránka"
              disabled={page >= pageCount}
              onClick={() => goTo(page + 1)}
            >
              Další
            </button>
          </div>
        ) : (
          <span data-testid="leaflet-page-counter">{leafletPageCounter(1, 1)}</span>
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
