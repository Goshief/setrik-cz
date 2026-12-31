"use client";

import { useEffect, useState, type RefObject } from "react";
import { readLocationPreferences } from "@/components/LocationPreferences";
import { branchesWithinRadius } from "@/lib/location";
import type { StoreBranchRow } from "@/lib/storeBranches";
import Image from "next/image";
import Link from "next/link";
import { useShoppingList } from "@/hooks/useShoppingList";
import { compactKauflandCoverPin, rankedPrices, leafletLink, productPinStyles, type PageOffer, type PagePrice, type PageViewport } from "@/lib/leafletPins";

const money=new Intl.NumberFormat("cs-CZ",{style:"currency",currency:"CZK"});
type Source=RefObject<HTMLCanvasElement|null>;
function Nearby({store}:{store:string}){
  const [rows,setRows]=useState<StoreBranchRow[]>([]);
  const [prefs,setPrefs]=useState<ReturnType<typeof readLocationPreferences>|null>(null);
  useEffect(()=>{
    const refresh=()=>setPrefs(readLocationPreferences());
    refresh();window.addEventListener("setrik-location-changed",refresh);
    const ctrl=new AbortController();
    fetch("/api/letaky/pobocky?store="+encodeURIComponent(store),{signal:ctrl.signal})
      .then(async r=>{if(r.ok){const data=await r.json();if(Array.isArray(data))setRows(data);}}).catch(()=>{});
    return ()=>{ctrl.abort();window.removeEventListener("setrik-location-changed",refresh);};
  },[store]);
  if(prefs?.latitude==null||prefs.longitude==null)return <Link className="underline" href="/poloha">Nastavit polohu pro pobočky</Link>;
  const near=branchesWithinRadius(rows.map(b=>({...b,retailerId:b.retailer_id,active:b.is_active})),{latitude:prefs.latitude,longitude:prefs.longitude,radiusKm:prefs.radiusKm});
  if(!near.length)return <Link className="underline" href={"/obchody/"+encodeURIComponent(store)}>Přehled poboček</Link>;
  return <details><summary className="cursor-pointer underline">Pobočky do {prefs.radiusKm} km ({near.length})</summary>
    {near.slice(0,5).map(b=><Link className="block py-1 underline" key={b.id} href={"/obchody/"+encodeURIComponent(store)+"/"+encodeURIComponent(String(b.id))}>{b.address_line}, {b.city}</Link>)}
    <span>Dostupnost zboží se může lišit.</span></details>;
}
function Price({item,local=true}:{item:PagePrice;local?:boolean}) {
  const old=item.standard && item.standard>item.price?item.standard:null;
  return <div className="flex items-start justify-between gap-2 py-3">
    <div><strong>{item.store}</strong><small className="block text-slate-600">Platí do {item.until.split("-").reverse().join(". ")}</small>
      {item.note&&<small className="block">{item.note}</small>}
      {item.href&&<Link prefetch={false} href={item.href} className="text-sm font-bold text-emerald-800 underline">V letáku ↗</Link>}
      {local && item.storeId && <div className="mt-1 text-xs text-emerald-800"><Nearby store={item.storeId}/></div>}</div>
    <div className="shrink-0 text-right">{old && <del className="block text-xs text-slate-500">{money.format(old)}</del>}
      <strong className="inline-block rounded-lg bg-amber-200 px-2 py-1 text-base text-slate-950">{money.format(item.price)}</strong>
      {old && <small className="block font-bold text-emerald-800">−{Math.round(100*(1-item.price/old))} %</small>}
      {item.card && <small className="block font-bold text-amber-900">{item.storeId==="lidl"?"S Lidl Plus":item.storeId==="albert"?"S aplikací":"S kartou"}</small>}</div>
  </div>;
}

function Actions({item,page}:{item:PageOffer;page:number}) {
  const {entries,addEntry,addManualEntry,loading}=useShoppingList();
  const editionOnly=item.id.startsWith("page-note-");
  const label=[item.name,item.pack].filter(Boolean).join(" ");
  const added=entries.some(e=>editionOnly ? e.type==="manual" && e.label===label : e.offerId===item.id);
  const [copied,mark]=useState("");
  async function share() {
    const url=leafletLink(window.location.href,page,item.id);
    try {
      if (navigator.share) await navigator.share({title:item.name,url});
      else {await navigator.clipboard.writeText(url); mark("Zkopírováno");}
    } catch (error) {
      if (!(error instanceof Error && error.name==="AbortError")) mark(url);
    }
  }
  return <div className="my-3 grid gap-2">
    {added ? <Link className="rounded-xl bg-emerald-50 p-3 text-center font-bold text-emerald-900" href="/muj-nakupni-seznam">V seznamu · Otevřít →</Link> :
      <button disabled={loading} type="button" className="rounded-xl bg-emerald-800 p-3 font-bold text-white" onClick={()=>editionOnly ? addManualEntry(label) : addEntry({
        type:"product",label:[item.name,item.pack].filter(Boolean).join(" "),offerId:item.id,
        storeId:item.storeId,storeName:item.store,nameHint:item.name.slice(0,120),price:item.price,
      })}>+ Přidat do nákupního seznamu</button>}
    <button type="button" className="rounded-xl border border-emerald-700 p-2 text-emerald-900" onClick={share}>Sdílet nabídku</button>
    {copied && <span className="break-all select-all">{copied}</span>}
  </div>;
}

export type Selection={page:number; item:PageOffer};
export type SharedPanel={firstOffers?:PageOffer[];cache:ReturnType<typeof import("@/lib/leafletOfferCache").createOfferCache>;active:Selection|null; choose:(s:Selection|null)=>void};

export function OfferPanel({active,choose}:SharedPanel){
  if(!active)return <aside className="hidden self-start rounded-2xl bg-white p-5 shadow-sm lg:sticky lg:top-24 lg:block">Klikni na výrobek v letáku a porovnej ceny.</aside>;
  const {item,page}=active;
  const preview=item.reviewStatus==="quarantine";
  const prices=preview?[]:rankedPrices(item);
  function close(){
    const url=new URL(window.location.href);
    url.searchParams.delete("polozka");
    window.history.replaceState(window.history.state,"",url);
    choose(null);
  }
  return <aside aria-label="Detail nabídky" aria-live="polite" className="fixed inset-x-0 bottom-0 z-20 max-h-[50dvh] overflow-y-auto rounded-2xl border border-emerald-100 bg-white p-4 shadow-lg lg:sticky lg:top-24 lg:max-h-[76dvh] lg:self-start">
    <button type="button" className="float-right rounded-full bg-emerald-50 p-2" aria-label="Zavřít detail" onClick={close}>✕</button>
    <p className="text-xs text-emerald-800">Strana {page}</p>
    {item.photo&&<Image key={item.photo} alt={item.name} src={item.photo} unoptimized width={112} height={112} className="mx-auto h-28 w-28 object-contain" onError={e=>{e.currentTarget.hidden=true;}}/>}
    {preview&&<p className="mt-2 rounded-lg bg-violet-100 p-2 text-sm font-bold text-violet-900">Karanténa · pouze náhled, neověřená nabídka</p>}
    <h2 className="text-lg font-bold">{item.name}</h2><p>{item.pack}</p>
    {preview?<p className="mt-3 rounded-xl bg-violet-50 p-3">Cena a balení nejsou ověřené. Položku nelze přidat jako schválenou nabídku.</p>:item.hint?<p className="mt-3 rounded-xl bg-amber-50 p-3">Automaticky načtený název. Cenu a podmínky ověř v letáku.</p>:<>
    <h3 className="my-3 font-semibold">{item.similar?"Podobné nabídky · varianty se liší":"Ceny v obchodech"}</h3>
    {prices.map(p=>{
      const best=!item.similar&&prices.length>1&&p.price===prices[0].price;
      return <div key={p.storeId??p.store} className={best?"rounded-xl bg-emerald-50 p-2":""}>
        {best&&<strong className="text-xs text-emerald-900">Nejnižší cena{p.card?" s kartou":""}</strong>}
        <Price item={p} local={p!==item||!/pouze online|jen Lidl Outlet/i.test(item.name)}/>
      </div>;
    })}
    {prices.length<2&&<p className="py-2 text-sm">Další ověřenou cenu stejného balení zatím nemáme.</p>}
    <Actions key={item.id} item={item} page={page}/></>}
  </aside>;
}

export function LeafletPins({id,page,view,listOnly,catalog,jump,panel}:{panel?:SharedPanel;source:Source;catalog:PageOffer[]|null;jump:(page:number,id:string)=>void;id:string;page:number;view:PageViewport|null;listOnly:boolean}) {
  const cache=panel?.cache;
  const [offers,setOffers]=useState<PageOffer[] | null>(()=>cache?.get(page)??(page===1 && panel?.firstOffers?.length ? panel.firstOffers : null));
  const [attempt,retry]=useState(0);
  const [error,setError]=useState(false);
  const [localSelected,setSelected]=useState("");
  const selected=panel?(panel.active?.page===page?panel.active.item.id:""):localSelected;
  const [term,setTerm]=useState("");
  function select(value:string){
    const item=offers?.find(o=>o.id===value);
    if(panel)panel.choose(item?{page,item}:null);
    else setSelected(value);
    const url=new URL(window.location.href);
    url.searchParams.set("strana",String(page));
    if(value)url.searchParams.set("polozka",value);else url.searchParams.delete("polozka");
    window.history.replaceState(window.history.state,"",url);
  }
  useEffect(()=>{
    // Server-rendered cover is a preview, not a loaded API response.
    const preview=new URLSearchParams(window.location.search).get("include_quarantine")==="preview";
    if(!preview&&cache?.get(page))return;
    const controller=new AbortController();
    fetch("/api/letaky/"+encodeURIComponent(id)+"/offers?page="+page+(preview?"&include_quarantine=preview":""),{signal:controller.signal})
      .then(async response=>{
        if (!response.ok) throw new Error();
        const data=await response.json();
        if (!Array.isArray(data)) throw new Error();
        if (!controller.signal.aborted) {
          if(!preview)cache?.put(page,data);
          setError(false);
          setOffers(data);
          const query=new URLSearchParams(window.location.search);
          if (Number(query.get("strana"))===page) setSelected(query.get("polozka") ?? "");
        }
      }).catch(()=>{if (!controller.signal.aborted) setError(true);});
    return ()=>controller.abort();
  },[id,page,cache,attempt,panel?.firstOffers]);
  const choose=panel?.choose;
  const target=panel?.active;
  useEffect(()=>{
    if(!choose||!offers)return;
    const query=new URLSearchParams(location.search);
    if(Number(query.get("strana"))!==page)return;
    const item=offers.find(o=>o.id===query.get("polozka"));
    if(item&&target?.item!==item)choose({page,item});
  },[choose,target,page,offers]);
  if(!view)return null;
  const current=offers?.find(o=>o.id===selected);
  const sorted=[...(offers ?? [])].sort((a,b)=>(a.box && b.box ? b.box[3]-a.box[3] : Number(!!b.box)-Number(!!a.box)));
  const styles=listOnly?[]:productPinStyles(sorted,view);
  if(listOnly && catalog){
    const clean=(s:string)=>s.toLowerCase().normalize("NFD").replace(/\p{M}/gu,"");
    const matches=catalog.filter(o=>clean(o.name+" "+o.pack).includes(clean(term.trim()))).sort((a,b)=>(a.page??1)-(b.page??1));
    return <section className="mx-auto max-w-3xl p-4"><input className="mb-3 w-full rounded-xl border bg-white p-3" aria-label="Hledat v letáku" placeholder="Hledat v celém letáku…" value={term} onChange={e=>setTerm(e.target.value)}/><p className="mb-2 text-sm">Nalezeno {matches.length} z {catalog.length}</p>{matches.map(o=><button type="button" className="mb-2 flex w-full items-center justify-between gap-2 rounded-xl bg-white p-3 text-left hover:bg-emerald-50" key={o.id} onClick={()=>{select(o.id);jump(o.page??page,o.id);}}><span><strong>{o.name}</strong> {o.pack}<small className="block text-emerald-800">Strana {o.page} ↗</small></span><strong className="shrink-0 text-emerald-900">{(o.reviewStatus==="quarantine"?"Karanténa · pouze náhled":o.hint?"Ověřit v PDF":money.format(o.price))}{o.card&&<small className="block">S kartou</small>}</strong></button>)}</section>;
  }
  return <>
    {!listOnly && <div style={{aspectRatio: view.width+" / "+view.height}} className="pointer-events-none relative col-start-1 row-start-1 w-full self-start">
    {sorted.map((o,index)=>{
      const style=id==="2e14c8ea-82d7-4d88-b0a5-b40fdb046c96" && page===1 && o.id==="2211"
        ? compactKauflandCoverPin(styles[index]) : styles[index];
      return style && <button key={o.id} type="button" aria-pressed={selected===o.id}
        aria-label={o.name+" "+(o.reviewStatus==="quarantine"?"Karanténa, pouze náhled":o.hint?"Ověřit v PDF":money.format(o.price))+(o.card?" s kartou":"")}
        onClick={()=>select(o.id)}
        style={style} className={"pointer-events-auto absolute rounded-lg border-2 transition hover:border-white hover:bg-emerald-400/20 focus-visible:outline-4 focus-visible:outline-emerald-700 "+
          (o.reviewStatus==="quarantine"?(selected===o.id?"border-violet-700 bg-violet-400/25 ring-2 ring-violet-600":"border-dashed border-violet-600/80 bg-violet-300/10"):(selected===o.id?"border-white bg-emerald-400/20 ring-2 ring-emerald-700":"border-emerald-500/35"))}>
        {o.reviewStatus==="quarantine"&&<span className="pointer-events-none absolute left-1 top-1 rounded bg-violet-800 px-1 text-[10px] font-bold text-white">Náhled</span>}
        <span aria-hidden className="pointer-events-none absolute right-1 top-1 grid h-6 w-6 place-items-center rounded-full bg-white text-emerald-950 shadow"><svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="10.5" cy="10.5" r="6"/><path d="m15 15 5 5"/></svg></span>
      </button>;
    })}
    </div>}
    {panel&&error&&<button type="button" className="rounded-lg border bg-white p-3" onClick={()=>{setError(false);retry(n=>n+1);}}>Zkusit znovu načíst nabídky na straně {page}</button>}
    {!panel&&<aside aria-label="Nabídky na stránce" aria-live="polite" key={selected} ref={node=>{
        if (node && current && !listOnly && window.innerWidth<1024 && node.getBoundingClientRect().top>window.innerHeight*0.65)
          node.scrollIntoView({block:"start"});
      }}
      className={listOnly ? "mx-auto max-w-2xl bg-white p-4" : "self-start max-h-[45vh] w-full overflow-y-auto rounded-2xl border border-emerald-100 bg-white p-4 text-sm text-slate-900 shadow-sm lg:sticky lg:top-4 lg:max-h-[75vh]"}>
      {error ? <p>Nabídky se nepodařilo načíst. Letákem můžeš dál listovat.</p> :
        !offers ? <p>Načítám nabídky…</p> :
        !offers.length ? <p>Na této straně zatím nejsou ověřené nabídky.</p> :
        current ? <>
          <button type="button" className="mb-3 font-semibold text-emerald-800" onClick={()=>select("")}>← Nabídky ({offers.length})</button>
          <div className="flex items-center gap-3">{current.photo&&<Image src={current.photo} alt={current.name} width={90} height={90} unoptimized/>}<div>
            <h2 className="text-lg font-bold leading-tight">{current.name}</h2>
            <p className="mt-1 text-slate-600">{current.pack}</p></div></div>
          {current.reviewStatus==="quarantine"&&<p className="mt-3 rounded-lg bg-violet-100 p-3 font-semibold text-violet-900">Karanténa · neověřený náhled. Cenu a balení ověř v originálním letáku.</p>}
          {current.hint&&current.reviewStatus!=="quarantine"&&<p className="mt-3 rounded-lg bg-amber-50 p-3 font-semibold text-amber-900">Orientační označení výrobku v letáku. Cena, balení a podmínky zatím nejsou ověřené.</p>}
          {current.reviewStatus!=="quarantine"&&!current.hint&&<><h3 className="mb-2 mt-5 font-bold">Ceny v obchodech</h3>
          <div className="rounded-xl bg-emerald-50 px-3"><Price item={current} local={!/pouze online|jen Lidl Outlet/i.test(current.name)}/></div>
          {current.others.length ? current.others.map(p=><Price key={p.store} item={p}/>) :
            <p className="mt-2 text-xs text-slate-600">Další ověřenou cenu stejného balení zatím nemáme.</p>}
          <Actions key={current.id} item={current} page={page}/></>}
        </> : <>
          <h2 className="mb-2 text-lg font-bold">Nabídky na straně {page} · {offers.length}</h2>
          {sorted.map(o=><button type="button" key={o.id} className="block w-full border-t border-slate-100 py-3 text-left hover:bg-emerald-50"
            onClick={()=>select(o.id)}>{o.name} {o.pack}<strong className="block text-emerald-800">{(o.reviewStatus==="quarantine"?"Karanténa · pouze náhled":o.hint?"Ověřit v PDF":money.format(o.price))}{o.card?" s kartou":""}</strong></button>)}
        </>}
    </aside>}
  </>;
}
