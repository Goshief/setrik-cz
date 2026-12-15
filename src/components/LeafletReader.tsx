"use client";

import { LeafletPins } from "./LeafletPins";
import { linkedPage, type PageViewport } from "@/lib/leafletPins";
import { completeBeansTask } from "@/lib/completeBeansTask";
import { useEffect, useRef, useState } from "react";
import type { PDFDocumentProxy } from "pdfjs-dist";
import { LeafletCover } from "@/components/LeafletCover";
import { loadLeafletPdfLibrary } from "@/lib/browserLeafletPdf";

type Props = { imagePages?:number|null; id: string; coverHref: string | null; retailerName: string; viewerHref: string };

export function LeafletReader({ id, coverHref, retailerName, viewerHref, imagePages }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [opened, setOpened] = useState(true);
  const [images,setImages]=useState(!!imagePages);
  const [pdf, setPdf] = useState<PDFDocumentProxy | null>(null);
  const total=images?imagePages:pdf?.numPages;
  const [pageNumber, setPageNumber] = useState(1);
  const [readyPage, setReadyPage] = useState(0);
  const [view,setView] = useState<PageViewport | null>(null);
  const [failed, setFailed] = useState(false);
  const embedded = viewerHref.startsWith("/api/letaky/");

  useEffect(() => {
    if (images || !embedded || (!opened && !new URLSearchParams(window.location.search).has("polozka") && !new URLSearchParams(window.location.search).has("strana"))) return;
    let active = true;
    let close: (() => void) | undefined;

    void loadLeafletPdfLibrary().then(async (library) => {
      if (!active) return;
      const task = library.getDocument({
        url: viewerHref + "?reader=1",
        disableAutoFetch: true,
        disableStream: true,
        rangeChunkSize: 2 * 1024 * 1024,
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
  }, [opened, embedded, viewerHref, images]);

  useEffect(() => {
    if(images && imagePages){
      if(pageNumber===1 && linkedPage(window.location.search,imagePages)!==1){setPageNumber(linkedPage(window.location.search,imagePages));return;}
      const target=canvas.current;
      if(!target)return;
      const n=linkedPage(window.location.search,imagePages);
      let active=true;
      const image=new Image();
      const fallback=()=>{if(active)setImages(false);};
      const timer=window.setTimeout(fallback,5500);
      image.onerror=fallback;
      image.onload=()=>{
        if(!active)return;
        window.clearTimeout(timer);
        const ctx=target.getContext("2d");
        if(!ctx){fallback();return;}
        target.width=image.naturalWidth;target.height=image.naturalHeight;
        ctx.drawImage(image,0,0);
        const height=target.height;
        setView({width:target.width,height,convertToViewportRectangle:([x,y,r,t])=>[2*x,height-2*y,2*r,height-2*t]});
        setPageNumber(n);setReadyPage(n);
        for (const neighbor of [n + 1, n - 1]) {
          if (neighbor >= 1 && neighbor <= imagePages) {
            const preload = new Image();
            preload.src = "/api/letaky/" + encodeURIComponent(id) + "/page?n=" + neighbor;
          }
        }
        if(n>1)void completeBeansTask("leaflet_page");
      };
      image.src="/api/letaky/"+encodeURIComponent(id)+"/page?n="+n;
      return ()=>{active=false;window.clearTimeout(timer);image.onload=null;image.onerror=null;};
    }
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
  }, [pdf, pageNumber, images, imagePages, id]);

  const [listOnly,setListOnly]=useState(false);
  const [catalog,setCatalog]=useState<import("@/lib/leafletPins").PageOffer[]|null>(null);
  useEffect(()=>{
    if(!pdf&&!images)return;
    const controller=new AbortController();
    fetch("/api/letaky/"+encodeURIComponent(id)+"/offers?page=all",{signal:controller.signal})
      .then(async r=>{if(r.ok){const rows=await r.json();if(Array.isArray(rows)&&!controller.signal.aborted)setCatalog(rows);}})
      .catch(()=>{});
    return ()=>controller.abort();
  },[pdf,id,images]);
  function jump(page:number,offer=""){
    const url=new URL(window.location.href);
    url.searchParams.set("strana",String(page));
    if(offer)url.searchParams.set("polozka",offer);else url.searchParams.delete("polozka");
    window.history.replaceState(window.history.state,"",url);
    setListOnly(false);setPageNumber(page);
    canvas.current?.parentElement?.scrollIntoView({block:"start"});
  }
  const interactive = !!total && !!view && readyPage === pageNumber && !failed;
  return (
    <div className="overflow-clip rounded-2xl border border-emerald-100 bg-white">
      <div className="flex flex-wrap items-center justify-between gap-3 bg-emerald-50 p-3 text-sm font-semibold text-emerald-950">
        {total && !failed && !listOnly ? (
          <nav aria-label="Stránky letáku" className="flex items-center gap-3">
            <button type="button" className="rounded border border-emerald-800 px-3 py-2 disabled:opacity-50" disabled={pageNumber <= 1 || readyPage !== pageNumber} onClick={() => jump(pageNumber - 1)}>Předchozí</button>
            <span aria-live="polite">{pageNumber} / {total}</span>
            <button type="button" className="rounded border border-emerald-800 px-3 py-2 disabled:opacity-50" disabled={pageNumber >= total || readyPage !== pageNumber} onClick={() => jump(pageNumber + 1)}>Další</button>
          </nav>
        ) : !pdf && embedded && !failed ? (
          <button type="button" className="rounded-lg bg-emerald-800 px-4 py-2 text-white disabled:opacity-70" disabled={opened} onClick={() => setOpened(true)}>
            {opened ? "Načítám leták…" : "Listovat celým letákem"}
          </button>
        ) : <span>{listOnly?"Všechny nabídky":"První strana"}</span>}
        {interactive && <button type="button" className="rounded-full bg-emerald-800 px-4 py-2 text-white" onClick={()=>setListOnly(!listOnly)}>{listOnly?"Zobrazit leták":catalog?"Nabídky ("+catalog.length+")":"Nabídky na straně"}</button>}
        <a href={viewerHref} target="_blank" rel="noreferrer" className="underline">Otevřít leták samostatně</a>
      </div>
      <div className={interactive && !listOnly ? "grid grid-cols-1 gap-4 bg-slate-50 p-2 lg:grid-cols-[minmax(0,1fr)_20rem] lg:items-start lg:grid-rows-[auto]" : "bg-slate-50"}>
        {(!embedded || failed) && <LeafletCover id={id} coverHref={coverHref} retailerName={retailerName} priority imageStyle={{ width: "100%", height: "min(74vh, 780px)", objectFit: "contain" }} />}
        {embedded && !readyPage && !failed && <p role="status" className="p-6 text-center text-slate-600">Načítám leták…</p>}
        {failed && <p role="alert" className="p-3 text-center">Čtečku se nepodařilo načíst. Celý leták můžeš otevřít samostatně.</p>}
        <canvas ref={canvas} hidden={!readyPage || failed || listOnly} aria-label={`Leták ${retailerName}, strana ${readyPage}`} className="col-start-1 row-start-1 h-auto w-full self-start" />
        {interactive && view && <LeafletPins catalog={catalog} jump={jump} source={canvas} listOnly={listOnly} key={id+":"+readyPage} id={id} page={readyPage} view={view} />}
      </div>
    </div>
  );
}

