"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import type { ActiveLeaflet } from "@/lib/activeLeaflet";
import styles from "./HomeCenitoBlocks.module.css";

type EmblaApi = {
  scrollPrev(): void;
  scrollNext(): void;
  canScrollPrev(): boolean;
  canScrollNext(): boolean;
  on(event: "select" | "reInit", callback: () => void): EmblaApi;
  off(event: "select" | "reInit", callback: () => void): EmblaApi;
  destroy(): void;
};

type EmblaFactory = (
  root: HTMLElement,
  options?: { align?: "start" | "center" | "end"; containScroll?: "trimSnaps" | "keepSnaps"; dragFree?: boolean; loop?: boolean },
) => EmblaApi;

declare global {
  interface Window {
    EmblaCarousel?: EmblaFactory;
  }
}

const EMBLA_SRC = "https://cdn.jsdelivr.net/npm/embla-carousel@8.6.0/embla-carousel.umd.js";
let emblaScriptPromise: Promise<void> | null = null;

function loadEmblaScript(): Promise<void> {
  if (typeof window === "undefined") return Promise.resolve();
  if (window.EmblaCarousel) return Promise.resolve();
  if (emblaScriptPromise) return emblaScriptPromise;

  emblaScriptPromise = new Promise<void>((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>(`script[src="${EMBLA_SRC}"]`);
    if (existing) {
      existing.addEventListener("load", () => resolve(), { once: true });
      existing.addEventListener("error", () => reject(new Error("embla_load_failed")), { once: true });
      return;
    }

    const script = document.createElement("script");
    script.src = EMBLA_SRC;
    script.async = true;
    script.crossOrigin = "anonymous";
    script.addEventListener("load", () => resolve(), { once: true });
    script.addEventListener("error", () => reject(new Error("embla_load_failed")), { once: true });
    document.head.appendChild(script);
  });

  return emblaScriptPromise;
}

export function HomeLeafletCarousel({ leaflets }: { leaflets: ActiveLeaflet[] }) {
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const apiRef = useRef<EmblaApi | null>(null);
  const [canPrev, setCanPrev] = useState(false);
  const [canNext, setCanNext] = useState(false);

  const syncButtons = useCallback(() => {
    const api = apiRef.current;
    setCanPrev(Boolean(api?.canScrollPrev()));
    setCanNext(Boolean(api?.canScrollNext()));
  }, []);

  useEffect(() => {
    let cancelled = false;

    void loadEmblaScript()
      .then(() => {
        if (cancelled || !viewportRef.current || !window.EmblaCarousel) return;
        const api = window.EmblaCarousel(viewportRef.current, {
          align: "start",
          containScroll: "trimSnaps",
          dragFree: false,
          loop: false,
        });
        apiRef.current = api;
        api.on("select", syncButtons).on("reInit", syncButtons);
        syncButtons();
      })
      .catch(() => {
        // CSS overflow remains a fully usable swipe/scroll fallback.
      });

    return () => {
      cancelled = true;
      const api = apiRef.current;
      if (api) {
        api.off("select", syncButtons).off("reInit", syncButtons);
        api.destroy();
        apiRef.current = null;
      }
    };
  }, [syncButtons]);

  return (
    <div className={styles.leafletCarouselShell}>
      <div className={styles.leafletCarouselControls} aria-label="Ovládání letáků">
        <button
          type="button"
          className={styles.leafletCarouselButton}
          onClick={() => apiRef.current?.scrollPrev()}
          disabled={!canPrev}
          aria-label="Předchozí letáky"
        >
          ←
        </button>
        <button
          type="button"
          className={styles.leafletCarouselButton}
          onClick={() => apiRef.current?.scrollNext()}
          disabled={!canNext}
          aria-label="Další letáky"
        >
          →
        </button>
      </div>

      <div className={styles.leafletCarouselViewport} ref={viewportRef}>
        <div className={styles.leafletCarouselTrack}>
          {leaflets.map((leaflet) => (
            <div className={styles.leafletCarouselSlide} key={leaflet.id}>
              <Link href={leaflet.href} className={styles.leafletCard}>
                <div className={styles.leafletVisual}>
                  {leaflet.coverHref ? (
                    <img
                      src={leaflet.coverHref}
                      alt={`${leaflet.retailerName} – ${leaflet.title}`}
                      className={styles.leafletImage}
                      loading="lazy"
                    />
                  ) : (
                    <span className={styles.leafletFallback}>{leaflet.retailerName}</span>
                  )}
                </div>
                <div className={styles.leafletBody}>
                  <strong>{leaflet.retailerName}</strong>
                  <span>{leaflet.title}</span>
                  <b>{leaflet.validLabel}</b>
                </div>
              </Link>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
