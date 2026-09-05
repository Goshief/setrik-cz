"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent, type TouchEvent } from "react";
import styles from "./LeafletPdfViewer.module.css";

type PdfPage = {
  getViewport(options: { scale: number }): { width: number; height: number };
  render(options: { canvasContext: CanvasRenderingContext2D; viewport: { width: number; height: number } }): { promise: Promise<void>; cancel?: () => void };
};

type PdfDocument = {
  numPages: number;
  getPage(page: number): Promise<PdfPage>;
  destroy(): Promise<void> | void;
};

type PdfJsLib = {
  GlobalWorkerOptions: { workerSrc: string };
  getDocument(source: string | { url: string; withCredentials?: boolean }): { promise: Promise<PdfDocument>; destroy?: () => void };
};

declare global {
  interface Window {
    pdfjsLib?: PdfJsLib;
  }
}

const PDFJS_VERSION = "3.11.174";
const PDFJS_SRC = `https://cdn.jsdelivr.net/npm/pdfjs-dist@${PDFJS_VERSION}/build/pdf.min.js`;
const PDFJS_WORKER = `https://cdn.jsdelivr.net/npm/pdfjs-dist@${PDFJS_VERSION}/build/pdf.worker.min.js`;
let scriptPromise: Promise<void> | null = null;

function loadPdfJs(): Promise<void> {
  if (window.pdfjsLib) return Promise.resolve();
  if (scriptPromise) return scriptPromise;
  scriptPromise = new Promise((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>(`script[src="${PDFJS_SRC}"]`);
    if (existing) {
      existing.addEventListener("load", () => resolve(), { once: true });
      existing.addEventListener("error", () => reject(new Error("pdfjs_load_failed")), { once: true });
      return;
    }
    const script = document.createElement("script");
    script.src = PDFJS_SRC;
    script.async = true;
    script.crossOrigin = "anonymous";
    script.addEventListener("load", () => resolve(), { once: true });
    script.addEventListener("error", () => reject(new Error("pdfjs_load_failed")), { once: true });
    document.head.appendChild(script);
  });
  return scriptPromise;
}

function pageFromLocation(): number {
  if (typeof window === "undefined") return 1;
  const raw = Number.parseInt(new URL(window.location.href).searchParams.get("page") || "1", 10);
  return Number.isFinite(raw) && raw > 0 ? raw : 1;
}

export function LeafletPdfViewer({
  fileHref,
  title,
  fallbackCoverHref,
}: {
  fileHref: string;
  title: string;
  fallbackCoverHref?: string | null;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const pdfRef = useRef<PdfDocument | null>(null);
  const touchStartX = useRef<number | null>(null);
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  const [page, setPage] = useState(1);
  const [pageCount, setPageCount] = useState(0);
  const [zoom, setZoom] = useState(1);
  const [renderTick, setRenderTick] = useState(0);

  const safePage = useMemo(() => Math.max(1, Math.min(pageCount || 1, page)), [page, pageCount]);

  const goTo = useCallback((next: number) => {
    setPage((current) => {
      const max = pageCount || Number.MAX_SAFE_INTEGER;
      return Math.max(1, Math.min(max, next || current));
    });
  }, [pageCount]);

  useEffect(() => {
    let cancelled = false;
    setStatus("loading");
    void loadPdfJs()
      .then(async () => {
        if (cancelled || !window.pdfjsLib) return;
        window.pdfjsLib.GlobalWorkerOptions.workerSrc = PDFJS_WORKER;
        const loadingTask = window.pdfjsLib.getDocument({ url: fileHref });
        const pdf = await loadingTask.promise;
        if (cancelled) {
          await pdf.destroy();
          return;
        }
        pdfRef.current = pdf;
        setPageCount(pdf.numPages);
        setPage(Math.min(pageFromLocation(), pdf.numPages || 1));
        setStatus("ready");
      })
      .catch((error) => {
        console.error("[leaflet-viewer] PDF load failed", error);
        if (!cancelled) setStatus("error");
      });
    return () => {
      cancelled = true;
      const pdf = pdfRef.current;
      pdfRef.current = null;
      if (pdf) void pdf.destroy();
    };
  }, [fileHref]);

  useEffect(() => {
    if (status !== "ready" || !pdfRef.current || !canvasRef.current) return;
    let cancelled = false;
    let renderTask: { promise: Promise<void>; cancel?: () => void } | null = null;
    void pdfRef.current.getPage(safePage).then((pdfPage) => {
      if (cancelled || !canvasRef.current || !stageRef.current) return;
      const base = pdfPage.getViewport({ scale: 1 });
      const availableWidth = Math.max(280, stageRef.current.clientWidth - 24);
      const fitScale = Math.min(2.2, availableWidth / Math.max(1, base.width));
      const scale = fitScale * zoom * Math.min(window.devicePixelRatio || 1, 2);
      const viewport = pdfPage.getViewport({ scale });
      const canvas = canvasRef.current;
      canvas.width = Math.round(viewport.width);
      canvas.height = Math.round(viewport.height);
      canvas.style.width = `${Math.round(viewport.width / Math.min(window.devicePixelRatio || 1, 2))}px`;
      canvas.style.height = "auto";
      const context = canvas.getContext("2d", { alpha: false });
      if (!context) throw new Error("canvas_context_unavailable");
      renderTask = pdfPage.render({ canvasContext: context, viewport });
      return renderTask.promise;
    }).catch((error) => {
      if (!cancelled) console.error("[leaflet-viewer] page render failed", error);
    });
    return () => {
      cancelled = true;
      renderTask?.cancel?.();
    };
  }, [safePage, status, zoom, renderTick]);

  useEffect(() => {
    if (status !== "ready") return;
    const url = new URL(window.location.href);
    if (safePage <= 1) url.searchParams.delete("page");
    else url.searchParams.set("page", String(safePage));
    window.history.replaceState(window.history.state, "", `${url.pathname}${url.search}${url.hash}`);
  }, [safePage, status]);

  useEffect(() => {
    const onResize = () => setRenderTick((value) => value + 1);
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === "ArrowLeft" || event.key === "PageUp") {
      event.preventDefault();
      goTo(safePage - 1);
    } else if (event.key === "ArrowRight" || event.key === "PageDown" || event.key === " ") {
      event.preventDefault();
      goTo(safePage + 1);
    } else if (event.key === "Home") {
      event.preventDefault();
      goTo(1);
    } else if (event.key === "End") {
      event.preventDefault();
      goTo(pageCount);
    } else if (event.key === "+" || event.key === "=") {
      event.preventDefault();
      setZoom((value) => Math.min(2.5, value + 0.2));
    } else if (event.key === "-") {
      event.preventDefault();
      setZoom((value) => Math.max(0.6, value - 0.2));
    }
  };

  const onTouchStart = (event: TouchEvent<HTMLDivElement>) => {
    touchStartX.current = event.touches[0]?.clientX ?? null;
  };
  const onTouchEnd = (event: TouchEvent<HTMLDivElement>) => {
    const start = touchStartX.current;
    touchStartX.current = null;
    const end = event.changedTouches[0]?.clientX;
    if (start == null || end == null || Math.abs(end - start) < 60) return;
    goTo(end < start ? safePage + 1 : safePage - 1);
  };

  const toggleFullscreen = async () => {
    const node = stageRef.current?.parentElement;
    if (!node) return;
    if (document.fullscreenElement) await document.exitFullscreen();
    else await node.requestFullscreen();
  };

  const share = async () => {
    const url = window.location.href;
    if (navigator.share) {
      await navigator.share({ title, url }).catch(() => undefined);
      return;
    }
    await navigator.clipboard?.writeText(url).catch(() => undefined);
  };

  if (status === "error") {
    return (
      <div className={styles.error} role="alert">
        <p>Leták se nepodařilo načíst v prohlížeči.</p>
        {fallbackCoverHref ? <img src={fallbackCoverHref} alt={`První strana – ${title}`} /> : null}
        <a href={fileHref}>Otevřít PDF</a>
      </div>
    );
  }

  return (
    <div
      className={styles.viewer}
      role="region"
      aria-label={`Prohlížeč letáku ${title}`}
      tabIndex={0}
      onKeyDown={onKeyDown}
    >
      <div className={styles.toolbar} role="toolbar" aria-label="Ovládání letáku">
        <button type="button" onClick={() => goTo(safePage - 1)} disabled={safePage <= 1 || status !== "ready"} aria-label="Předchozí strana">←</button>
        <label className={styles.pageControl}>
          <span>Strana</span>
          <input
            aria-label="Číslo strany"
            type="number"
            min={1}
            max={pageCount || 1}
            value={safePage}
            onChange={(event) => goTo(Number(event.target.value))}
            disabled={status !== "ready"}
          />
          <span>z {pageCount || "…"}</span>
        </label>
        <button type="button" onClick={() => goTo(safePage + 1)} disabled={status !== "ready" || safePage >= pageCount} aria-label="Další strana">→</button>
        <span className={styles.separator} aria-hidden="true" />
        <button type="button" onClick={() => setZoom((value) => Math.max(0.6, value - 0.2))} aria-label="Oddálit">−</button>
        <button type="button" onClick={() => setZoom(1)} aria-label="Přizpůsobit šířce">{Math.round(zoom * 100)} %</button>
        <button type="button" onClick={() => setZoom((value) => Math.min(2.5, value + 0.2))} aria-label="Přiblížit">+</button>
        <span className={styles.separator} aria-hidden="true" />
        <button type="button" onClick={() => void toggleFullscreen()} aria-label="Celá obrazovka">⛶</button>
        <button type="button" onClick={() => void share()} aria-label="Sdílet leták">Sdílet</button>
      </div>

      <div className={styles.stage} ref={stageRef} onTouchStart={onTouchStart} onTouchEnd={onTouchEnd}>
        {status === "loading" ? <p className={styles.loading}>Načítáme celý leták…</p> : null}
        <canvas ref={canvasRef} className={status === "ready" ? styles.canvas : styles.canvasHidden} aria-label={`Strana ${safePage} z ${pageCount || 1}`} />
      </div>
      <p className={styles.live} aria-live="polite" aria-atomic="true">
        {status === "ready" ? `Strana ${safePage} z ${pageCount}.` : "Načítání letáku."}
      </p>
    </div>
  );
}
