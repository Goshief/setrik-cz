"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState, type KeyboardEvent } from "react";
import type { ActiveLeaflet } from "@/lib/activeLeaflet";
import styles from "./HomeCenitoBlocks.module.css";

type EmblaApi = {
  scrollPrev(): void;
  scrollNext(): void;
  scrollTo(index: number): void;
  canScrollPrev(): boolean;
  canScrollNext(): boolean;
  selectedScrollSnap(): number;
  scrollSnapList(): number[];
  on(event: "select" | "reInit", callback: () => void): EmblaApi;
  off(event: "select" | "reInit", callback: () => void): EmblaApi;
  destroy(): void;
};

type EmblaFactory = (
  root: HTMLElement,
  options?: {
    align?: "start" | "center" | "end";
    containScroll?: "trimSnaps" | "keepSnaps";
    dragFree?: boolean;
    loop?: boolean;
  },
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
  const [selectedIndex, setSelectedIndex] = useState(0);

  const syncState = useCallback(() => {
    const api = apiRef.current;
    setCanPrev(Boolean(api?.canScrollPrev()));
    setCanNext(Boolean(api?.canScrollNext()));
    if (api) setSelectedIndex(api.selectedScrollSnap());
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
        api.on("select", syncState).on("reInit", syncState);
        syncState();
      })
      .catch(() => {
        // CSS overflow remains a fully usable swipe/scroll fallback.
      });

    return () => {
      cancelled = true;
      const api = apiRef.current;
      if (api) {
        api.off("select", syncState).off("reInit", syncState);
        api.destroy();
        apiRef.current = null;
      }
    };
  }, [syncState]);

  useEffect(() => {
    const viewport = viewportRef.current;
    if (!viewport) return;

    const onWheel = (event: WheelEvent) => {
      const horizontalIntent = Math.abs(event.deltaX) > Math.abs(event.deltaY);
      if (!horizontalIntent || Math.abs(event.deltaX) < 8) return;

      const api = apiRef.current;
      if (!api) return;

      if (event.deltaX > 0 && api.canScrollNext()) {
        event.preventDefault();
        api.scrollNext();
      } else if (event.deltaX < 0 && api.canScrollPrev()) {
        event.preventDefault();
        api.scrollPrev();
      }
    };

    viewport.addEventListener("wheel", onWheel, { passive: false });
    return () => viewport.removeEventListener("wheel", onWheel);
  }, []);

  const onKeyDown = useCallback((event: KeyboardEvent<HTMLDivElement>) => {
    const api = apiRef.current;
    if (!api) return;

    if (event.key === "ArrowLeft") {
      event.preventDefault();
      api.scrollPrev();
    } else if (event.key === "ArrowRight") {
      event.preventDefault();
      api.scrollNext();
    } else if (event.key === "Home") {
      event.preventDefault();
      api.scrollTo(0);
    } else if (event.key === "End") {
      event.preventDefault();
      api.scrollTo(Math.max(0, api.scrollSnapList().length - 1));
    }
  }, []);

  return (
    <div
      className={styles.leafletCarouselShell}
      role="region"
      aria-roledescription="carousel"
      aria-label="Aktuální akční letáky"
    >
      <div className={styles.leafletCarouselControls} aria-label="Ovládání letáků">
        <button
          type="button"
          className={styles.leafletCarouselButton}
          onClick={() => apiRef.current?.scrollPrev()}
          disabled={!canPrev}
          aria-label="Předchozí letáky"
          aria-controls="home-leaflet-carousel"
        >
          ←
        </button>
        <button
          type="button"
          className={styles.leafletCarouselButton}
          onClick={() => apiRef.current?.scrollNext()}
          disabled={!canNext}
          aria-label="Další letáky"
          aria-controls="home-leaflet-carousel"
        >
          →
        </button>
      </div>

      <div
        id="home-leaflet-carousel"
        className={styles.leafletCarouselViewport}
        ref={viewportRef}
        tabIndex={0}
        onKeyDown={onKeyDown}
        aria-label="Letáky. Použijte šipky vlevo a vpravo, Home nebo End."
      >
        <div className={styles.leafletCarouselTrack}>
          {leaflets.map((leaflet, index) => (
            <div
              className={styles.leafletCarouselSlide}
              key={leaflet.id}
              role="group"
              aria-roledescription="slide"
              aria-label={`${index + 1} z ${leaflets.length}: ${leaflet.retailerName}`}
            >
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

      <p className={styles.visuallyHidden} aria-live="polite" aria-atomic="true">
        {leaflets.length > 0 ? `Zobrazen leták ${selectedIndex + 1} z ${leaflets.length}.` : ""}
      </p>
    </div>
  );
}
