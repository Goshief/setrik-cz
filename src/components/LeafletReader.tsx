"use client";

import { LeafletPins } from "./LeafletPins";
import { linkedPage, type PageViewport } from "@/lib/leafletPins";
import { completeBeansTask } from "@/lib/completeBeansTask";
import { useEffect, useRef, useState } from "react";
import type { PDFDocumentProxy } from "pdfjs-dist";
import { LeafletCover } from "@/components/LeafletCover";
import { loadLeafletPdfLibrary } from "@/lib/browserLeafletPdf";

type Props = { id: string; coverHref: string | null; retailerName: string; viewerHref: string };

export function LeafletReader({ id, coverHref, retailerName, viewerHref }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [opened, setOpened] = useState(false);
  const [pdf, setPdf] = useState<PDFDocumentProxy | null>(null);
  const [pageNumber, setPageNumber] = useState(1);
  const [readyPage, setReadyPage] = useState(0);
  const [view,setView] = useState<PageViewport | null>(null);
  const [failed, setFailed] = useState(false);
  const embedded = viewerHref.startsWith("/api/letaky/");

  useEffect(() => {
    if (!embedded || (!opened && !new URLSearchParams(window.location.search).has("polozka"))) return;
    let active = true;
    let close: (() => void) | undefined;

    void loadLeafletPdfLibrary().then(async (library) => {
      if (!active) return;
      const task = library.getDocument({
        url: viewerHref + "?reader=1",
        disableAutoFetch: true,
        disableStream: true,
        rangeChunkSize: 256 * 1024,
      });
      close = () => { void task.destroy().catch(() => undefined); };
      const document = await task.promise;
      if (active) {
        setPageNumber(linkedPage(window.location.search,document.numPages));
        setPdf(document);
      }
    }).catch(() => { if (active) setFailed(true); });

    return () => {
      active = false;
      close?.();
    };
  }, [opened, embedded, viewerHref]);

  useEffect(() => {
    if (!pdf) return;
    const target = canvas.current;
    if (!target) return;
    let active = true;
    let cancel: (() => void) | undefined;
    void pdf.getPage(pageNumber).then(async (page) => {
      if (!active) return;
      const initial = page.getViewport({ scale: 1 });
      const viewport = page.getViewport({ scale: 1500 / Math.max(initial.width, initial.height) });
      target.width = Math.ceil(viewport.width);
      target.height = Math.ceil(viewport.height);
      const render = page.render({ canvas: target, viewport });
      cancel = () => render.cancel();
      await render.promise;
      if (active) {
        setView(viewport);
        setReadyPage(pageNumber);
        if (pageNumber > 1) void completeBeansTask("leaflet_page");
      }
    }).catch(() => { if (active) setFailed(true); });
    return () => {
      active = false;
      cancel?.();
    };
  }, [pdf, pageNumber]);

  const [listOnly,setListOnly]=useState(false);
  const interactive = !!view && readyPage === pageNumber && !failed;
  return (
    <div className="overflow-clip rounded-2xl border border-emerald-100 bg-white">
      <div className="flex flex-wrap items-center justify-between gap-3 bg-emerald-50 p-3 text-sm font-semibold text-emerald-950">
        {pdf && !failed ? (
          <nav aria-label="Stránky letáku" className="flex items-center gap-3">
            <button type="button" className="rounded border border-emerald-800 px-3 py-2 disabled:opacity-50" disabled={pageNumber <= 1 || readyPage !== pageNumber} onClick={() => setPageNumber(pageNumber - 1)}>Předchozí</button>
            <span aria-live="polite">{pageNumber} / {pdf.numPages}</span>
            <button type="button" className="rounded border border-emerald-800 px-3 py-2 disabled:opacity-50" disabled={pageNumber >= pdf.numPages || readyPage !== pageNumber} onClick={() => setPageNumber(pageNumber + 1)}>Další</button>
          </nav>
        ) : embedded && !failed ? (
          <button type="button" className="rounded-lg bg-emerald-800 px-4 py-2 text-white disabled:opacity-70" disabled={opened} onClick={() => setOpened(true)}>
            {opened ? "Načítám leták…" : "Listovat celým letákem"}
          </button>
        ) : <span>První strana</span>}
        {interactive && <button type="button" className="rounded-full bg-emerald-800 px-4 py-2 text-white" onClick={()=>setListOnly(!listOnly)}>{listOnly?"Zobrazit leták":"Jen nabídky"}</button>}
        <a href={viewerHref} target="_blank" rel="noreferrer" className="underline">Otevřít leták samostatně</a>
      </div>
      <div className={interactive && !listOnly ? "grid grid-cols-1 gap-4 bg-slate-50 p-2 lg:grid-cols-[minmax(0,1fr)_20rem] lg:items-start lg:grid-rows-[auto]" : "bg-slate-50"}>
        {(!readyPage || failed) && <LeafletCover id={id} coverHref={coverHref} retailerName={retailerName} priority imageStyle={{ width: "100%", height: "min(74vh, 780px)", objectFit: "contain" }} />}
        {failed && <p role="alert" className="p-3 text-center">Čtečku se nepodařilo načíst. Celý leták můžeš otevřít samostatně.</p>}
        <canvas ref={canvas} hidden={!readyPage || failed || listOnly} aria-label={`Leták ${retailerName}, strana ${readyPage}`} className="col-start-1 row-start-1 h-auto w-full self-start" />
        {interactive && view && <LeafletPins listOnly={listOnly} key={id+":"+readyPage} id={id} page={readyPage} view={view} />}
      </div>
    </div>
  );
}

