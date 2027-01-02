"use client";

import { Search } from "lucide-react";

import { forwardMargin, geometryFromPdf, verifiedImageGeometry, type PageGeometry } from "@/lib/leafletPreview";
import { resolveReaderMode } from "@/lib/leafletReaderMode";
import { createOfferCache } from "@/lib/leafletOfferCache";
import { LeafletPins, OfferPanel, type SharedPanel, type Selection } from "./LeafletPins";
import { linkedPage, type PageViewport } from "@/lib/leafletPins";
import { completeBeansTask } from "@/lib/completeBeansTask";
import { useEffect, useRef, useState } from "react";
import type { PDFDocumentProxy } from "pdfjs-dist";
import { LeafletCover } from "@/components/LeafletCover";
import { loadLeafletPdfLibrary, startLeafletReader } from "@/lib/browserLeafletPdf";

type ReaderPage=import("@/lib/readerPages").ReaderPage;
type Props = { images?:ReaderPage[]; firstOffers?:import("@/lib/leafletPins").PageOffer[]; imagePages?:number|null; id: string; coverHref: string | null; retailerName: string; viewerHref: string };

function ScrollPage({image,onBroken,id,page,coverHref,panel,retailerName,jump,catalog,viewerHref,pdf,pdfFailed}:{image?:ReaderPage;onBroken:()=>void;id:string;page:number;coverHref:string|null;panel:SharedPanel;retailerName:string;jump:(page:number,offer:string)=>void;catalog:import("@/lib/leafletPins").PageOffer[]|null;viewerHref:string;pdf:PDFDocumentProxy|null;pdfFailed:boolean}) {
  const section=useRef<HTMLElement>(null);
  const canvas=useRef<HTMLCanvasElement>(null);
  const counted=useRef(false);
  const [near,setNear]=useState(false);
  const [geometry,setGeometry]=useState<PageGeometry|null>(null);
  const [coverRatio,setCoverRatio]=useState(0);
  const [view,setView]=useState<PageViewport|null>(null);
  const [failed,setFailed]=useState(false);
  const preview=!image && page===1 && !!coverHref && !view;
  const aligned=geometry && coverRatio>0 && Math.abs(geometry.width/geometry.height-coverRatio)<0.002;
  const imageGeometry=image && geometry ? verifiedImageGeometry(geometry,image.width,image.height) : null;
  const overlay:PageViewport|null=image ? imageGeometry : view ?? (preview && aligned ? geometry : null);
  useEffect(()=>{
    const node=section.current;
    if(!node)return;
    // A cached image can finish before hydration attaches onLoadCapture.
    const img=page===1 ? node.querySelector("img") : null;
    const frame=img?.complete && img.naturalHeight ? requestAnimationFrame(()=>{
      if(img.isConnected && img.naturalHeight)setCoverRatio(img.naturalWidth/img.naturalHeight);
    }) : undefined;
    const observer=new IntersectionObserver(entries=>{
      const visible=entries.some(e=>e.isIntersecting);
      if(!visible){setGeometry(null);setView(null);setFailed(false);}
      setNear(visible);
    },{rootMargin:"0px 0px "+forwardMargin(node.clientWidth)+"px 0px"});
    observer.observe(node);
    return ()=>{
      if(frame!==undefined)cancelAnimationFrame(frame);
      observer.disconnect();
    };
  },[]);
  useEffect(()=>{
    if(!near){
      const target=canvas.current;
      if(target) target.width=target.height=0;
      return;
    }
    let active=true;
    if(!pdf)return;
    let cancel:(()=>void)|undefined;
    void pdf.getPage(page).then(async item=>{
      const target=canvas.current;
      if(!active||!target)return;
      const initial=item.getViewport({scale:1});
      const viewport=item.getViewport({scale:1500/Math.max(initial.width,initial.height)});
      setGeometry(geometryFromPdf(viewport));
      target.width=Math.ceil(viewport.width);target.height=Math.ceil(viewport.height);
      const render=item.render({canvas:target,viewport});
      cancel=()=>{render.cancel();item.cleanup();};
      await render.promise;
      if(active){setFailed(false);setView(viewport);}
    }).catch(()=>{if(active)setFailed(true);});
    return ()=>{active=false;cancel?.();};
  },[page,near,pdf]);
  useEffect(()=>{
    const node=section.current;
    if(!node || (!image&&!view) || page===1 || counted.current)return;
    const visible=new IntersectionObserver(entries=>{
      if(!counted.current && entries.some(e=>e.isIntersecting)){
        counted.current=true;
        visible.disconnect();
        void completeBeansTask("leaflet_page");
      }
    });
    visible.observe(node);
    return ()=>visible.disconnect();
  },[image,page,view]);
  return <section ref={section} id={"leaflet-page-"+page} className="scroll-mt-24">
    <p className="px-2 py-1 text-xs text-slate-600">Strana {page}</p>
    <div className="grid grid-cols-1 items-start">
      {image&&<div className="relative col-start-1 row-start-1 w-full bg-slate-100" style={{aspectRatio:image.width/image.height}}>
        {(page===1||near)&&<img src={image.src} alt={retailerName+", strana "+page} width={Math.round(image.width)} height={Math.round(image.height)}
          className="absolute inset-0 h-full w-full" fetchPriority={page===1?"high":"auto"} decoding="async" onError={onBroken}/>}
      </div>}
      {preview&&<div className="relative col-start-1 row-start-1 w-full overflow-hidden rounded-lg bg-slate-100"
        style={{aspectRatio:geometry?geometry.width/geometry.height:coverRatio||3/5}}
        onLoadCapture={event=>{
          const img=event.target;
          if(img instanceof HTMLImageElement && img.naturalHeight)setCoverRatio(img.naturalWidth/img.naturalHeight);
        }}>
        <LeafletCover id={id} retailerName={retailerName} coverHref={coverHref} priority imageClassName="absolute inset-0 h-full w-full object-contain"/>
        <span className="absolute bottom-2 right-2 rounded-lg bg-white/90 px-2 py-1 text-xs text-emerald-900">{failed||pdfFailed?"Náhled první strany":"Načítám plné rozlišení…"}</span>
      </div>}
      {!image&&!preview&&(!near||!view)&&!failed&&!pdfFailed&&<div style={{aspectRatio:coverRatio||({albert:0.574,kaufland:0.707,billa:0.621,penny:0.566} as Record<string,number>)[retailerName.toLowerCase()]||0.6}} className="col-start-1 row-start-1 grid place-items-center rounded-lg bg-slate-100 text-sm text-slate-500">Načítám stranu {page}…</div>}
      {(failed||pdfFailed)&&!view&&<p className="p-4">Strana není dostupná. <a className="underline" href={viewerHref+"#page="+page} target="_blank" rel="noreferrer">Otevřít originál PDF</a></p>}
      <canvas ref={canvas} hidden={!near||!view} aria-label={retailerName+", strana "+page} className="col-start-1 row-start-1 h-auto w-full self-start"/>
      {near&&(!pdfFailed||image||preview)&&<LeafletPins panel={panel} id={id} page={page} view={overlay} source={canvas} catalog={catalog} jump={jump} listOnly={false}/>}
    </div>
  </section>;
}

function ScrollLeaflet({images,firstOffers,id,coverHref,retailerName,viewerHref,imagePages}:Props) {
  const [broken,setBroken]=useState(false);
  const useImages=!!images?.length&&!broken;
  const [pdf,setPdf]=useState<PDFDocumentProxy|null>(null);
  const [pdfFailed,setPdfFailed]=useState(false);
  useEffect(()=>{
    let active=true;
    let close:(()=>void)|undefined;
    void (async()=>{
      if(!active)return;
      for(let attempt=0;attempt<3&&active;attempt++){
        const task=startLeafletReader(viewerHref+"?reader=1");
        close=()=>{void task.destroy().catch(()=>undefined);};
        try {
          const doc=await task.promise;
          if(active)setPdf(doc);
          return;
        } catch(error) {
          await task.destroy().catch(()=>undefined);
          if(!active)return;
          if(attempt===2)throw error;
          await new Promise(resolve=>setTimeout(resolve,500*(attempt+1)));
        }
      }
    })().catch(()=>{if(active)setPdfFailed(true);});
    return ()=>{active=false;close?.();};
  },[viewerHref,useImages]);
  const [quarantinePreview,setQuarantinePreview]=useState(false);
  useEffect(()=>{
    setQuarantinePreview(new URLSearchParams(window.location.search).get("include_quarantine")==="preview");
  },[]);
  function toggleQuarantinePreview(){
    const url=new URL(window.location.href);
    if(quarantinePreview)url.searchParams.delete("include_quarantine");
    else url.searchParams.set("include_quarantine","preview");
    window.location.assign(url.toString());
  }
  const [search,setSearch]=useState(false);
  const [term,setTerm]=useState("");
  const [catalog,setCatalog]=useState<import("@/lib/leafletPins").PageOffer[]|null>(null);
  const [catalogError,setCatalogError]=useState(false);
  const [active,choose]=useState<Selection|null>(null);
  const [cache]=useState(createOfferCache);
  const panel={active,choose,cache,firstOffers};
  useEffect(()=>{
    const n=linkedPage(window.location.search,pdf?.numPages??(useImages?images!.length:0));
    if(n===1)return;
    const frame=requestAnimationFrame(()=>{

      document.getElementById("leaflet-page-"+n)?.scrollIntoView({block:"start"});
    });
    return ()=>cancelAnimationFrame(frame);
  },[imagePages,pdf?.numPages,useImages,images]);
  useEffect(()=>{
    if(!search||catalog)return;
    const controller=new AbortController();
    fetch("/api/letaky/"+encodeURIComponent(id)+"/offers?page=all",{signal:controller.signal})
      .then(async r=>{if(!r.ok)throw new Error();const rows=await r.json();if(!Array.isArray(rows))throw new Error();if(!controller.signal.aborted){setCatalogError(false);setCatalog(rows);}})
      .catch(()=>{if(!controller.signal.aborted)setCatalogError(true);});
    return ()=>controller.abort();
  },[search,catalog,id]);
  function jump(page:number,offer:string){
    const url=new URL(window.location.href);
    url.searchParams.set("strana",String(page));
    if(offer)url.searchParams.set("polozka",offer);else url.searchParams.delete("polozka");
    window.history.replaceState(window.history.state,"",url);
    choose(null);
    setSearch(false);
    requestAnimationFrame(()=>document.getElementById("leaflet-page-"+page)?.scrollIntoView({block:"start"}));
  }
  const clean=(s:string)=>s.toLowerCase().normalize("NFD").replace(/\p{M}/gu,"");
  const matches=catalog?.filter(o=>clean(o.name+" "+o.pack).includes(clean(term.trim())));
  return <div className="rounded-2xl border border-emerald-100 bg-white">
    <div className="sticky top-0 z-10 flex flex-wrap items-center justify-between gap-3 rounded-t-2xl bg-emerald-50 p-3 text-sm font-semibold text-emerald-950">
      <span>{pdf?.numPages??(useImages?images!.length:0) ? `${pdf?.numPages??(useImages?images!.length:0)} stran · Posouvej dolů` : "Načítám počet stran…"}</span>
      <button type="button" aria-label={search?"Zobrazit celý leták":"Zelená lupa – hledat nabídky v celém letáku"} aria-expanded={search} className="inline-flex items-center gap-2 rounded-full bg-emerald-800 px-4 py-2 text-white shadow-sm hover:bg-emerald-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-800" onClick={()=>setSearch(!search)}><Search aria-hidden="true" size={18}/>{search?"Zobrazit leták":"Hledat nabídky v celém letáku"}</button>
      {retailerName.toLowerCase()==="kaufland"&&<button type="button" aria-pressed={quarantinePreview} className="rounded-full border border-violet-600 px-4 py-2 text-violet-900" onClick={toggleQuarantinePreview}>{quarantinePreview?"Vypnout náhled neověřených položek":"Zobrazit náhled neověřených položek"}</button>}
      <a href={viewerHref} target="_blank" rel="noreferrer" className="underline">Otevřít leták samostatně</a>
    </div>
    {search&&<section className="p-4"><input className="w-full rounded-xl border p-3" aria-label="Hledat v letáku" placeholder="Hledat v celém letáku…" value={term} onChange={e=>setTerm(e.target.value)}/>
      {catalogError?<p>Nabídky se nepodařilo načíst.</p>:!matches?<p>Načítám nabídky…</p>:<><p className="py-2">Nalezeno {matches.length}</p>{matches.map(o=><button type="button" key={o.id} className="block w-full border-t p-3 text-left" onClick={()=>jump(o.page??1,o.id)}>{o.name} {o.pack} · {o.hint?"Ověřit v PDF":o.price.toLocaleString("cs-CZ")+" Kč"} · strana {o.page}</button>)}</>}
    </section>}
    {pdfFailed&&!useImages&&<div role="alert" className="p-4"><p>Leták se nepodařilo načíst. Zkus to znovu nebo otevři originální PDF.</p><button type="button" className="underline" onClick={()=>window.location.reload()}>Načíst znovu</button></div>}
    {!search&&!active&&!(pdfFailed&&!coverHref&&!useImages)&&<p className="border-b border-emerald-100 bg-white px-4 py-2 text-center text-sm text-slate-600">Klikni na výrobek v letáku a porovnej ceny.</p>}
    <div hidden={search||(pdfFailed&&!coverHref&&!useImages)} className={search||(pdfFailed&&!coverHref&&!useImages)?"hidden":active?"grid items-start gap-3 bg-slate-50 p-2 lg:grid-cols-[minmax(0,1fr)_20rem]":"mx-auto w-full max-w-[980px] bg-slate-50 p-2"}>
      <div className="space-y-3">
      {Array.from({length:pdfFailed&&!useImages?1:Math.min(pdf?.numPages??(useImages?images!.length:0),250)},(_,i)=><ScrollPage image={useImages?images?.[i]:undefined} onBroken={()=>setBroken(true)} key={i+1} id={id} page={i+1} coverHref={coverHref} panel={panel} retailerName={retailerName} viewerHref={viewerHref} jump={jump} catalog={catalog} pdf={pdf} pdfFailed={pdfFailed}/>)}
      </div>{active&&<OfferPanel {...panel}/>}
    </div>
  </div>;
}

export function LeafletReader(props:Props) {
  if(resolveReaderMode({embedded:props.viewerHref.startsWith("/api/letaky/"),hasDocument:!!props.viewerHref,pageCount:props.imagePages??null})==="scroll")return <ScrollLeaflet key={props.id} {...props}/>;
  return <PagedLeafletReader {...props}/>;
}

function PagedLeafletReader({ id, coverHref, retailerName, viewerHref, imagePages }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [opened, setOpened] = useState(true);
  const [images,setImages]=useState(!!imagePages);
  const [pdf, setPdf] = useState<PDFDocumentProxy | null>(null);
  const total=pdf?.numPages??(images?imagePages:null);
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
        setView(null); // WebP without verified PDF geometry must not render guessed hotspots.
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
        {(!!total || !!images) && <button type="button" aria-label={listOnly?"Zobrazit celý leták":"Zelená lupa – hledat nabídky v celém letáku"} aria-expanded={listOnly} className="inline-flex items-center gap-2 rounded-full bg-emerald-800 px-4 py-2 text-white shadow-sm hover:bg-emerald-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-800" onClick={()=>setListOnly(!listOnly)}><Search aria-hidden="true" size={18}/>{listOnly?"Zobrazit leták":catalog?"Hledat v celém letáku ("+catalog.length+")":"Hledat v celém letáku"}</button>}
        <a href={viewerHref} target="_blank" rel="noreferrer" className="underline">Otevřít leták samostatně</a>
      </div>
      <div className={interactive && !listOnly ? "grid grid-cols-1 gap-4 bg-slate-50 p-2 lg:grid-cols-[minmax(0,1fr)_20rem] lg:items-start lg:grid-rows-[auto]" : "bg-slate-50"}>
        {!embedded && <LeafletCover id={id} coverHref={coverHref} retailerName={retailerName} priority imageStyle={{ width: "100%", height: "min(74vh, 780px)", objectFit: "contain" }} />}
        {embedded && !readyPage && !failed && <p role="status" className="p-6 text-center text-slate-600">Načítám leták…</p>}
        {failed && <p role="alert" className="p-3 text-center">Čtečku se nepodařilo načíst. Celý leták můžeš otevřít samostatně.</p>}
        <canvas ref={canvas} hidden={!readyPage || failed || listOnly} aria-label={`Leták ${retailerName}, strana ${readyPage}`} className="col-start-1 row-start-1 h-auto w-full self-start" />
        {interactive && view && <LeafletPins catalog={catalog} jump={jump} source={canvas} listOnly={listOnly} key={id+":"+readyPage} id={id} page={readyPage} view={view} />}
      </div>
    </div>
  );
}
