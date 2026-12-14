"use client";

import { useEffect, useState } from "react";
import { pinStyle, type PageOffer, type PagePrice, type PageViewport } from "@/lib/leafletPins";

const money=new Intl.NumberFormat("cs-CZ",{style:"currency",currency:"CZK"});
function Price({item}:{item:PagePrice}) {
  return <div className="flex items-center justify-between gap-2 py-2">
    <span>{item.store}<small className="block text-slate-600">do {item.until.split("-").reverse().join(". ")}</small></span>
    <span className="text-right font-bold text-emerald-900">{money.format(item.price)}
      {item.card && <small className="block text-amber-800">S kartou</small>}</span>
  </div>;
}

export function LeafletPins({id,page,view}:{id:string;page:number;view:PageViewport}) {
  const [offers,setOffers]=useState<PageOffer[] | null>(null);
  const [error,setError]=useState(false);
  const [selected,select]=useState("");
  useEffect(()=>{
    const controller=new AbortController();
    fetch("/api/letaky/"+encodeURIComponent(id)+"/offers?page="+page,{signal:controller.signal})
      .then(async response=>{
        if (!response.ok) throw new Error();
        const data=await response.json();
        if (!Array.isArray(data)) throw new Error();
        if (!controller.signal.aborted) setOffers(data);
      }).catch(()=>{if (!controller.signal.aborted) setError(true);});
    return ()=>controller.abort();
  },[id,page]);
  const current=offers?.find(o=>o.id===selected);
  const sorted=[...(offers ?? [])].sort((a,b)=>(a.box && b.box ? b.box[3]-a.box[3] : Number(!!b.box)-Number(!!a.box)));
  return <>
    <div style={{aspectRatio: view.width+" / "+view.height}} className="pointer-events-none relative col-start-1 row-start-1 w-full self-start">
    {sorted.map(o=>{
      const style=pinStyle(o.box,view);
      return style && <button key={o.id} type="button" aria-pressed={selected===o.id}
        aria-label={o.name+" "+money.format(o.price)+(o.card?" s kartou":"")}
        onClick={()=>select(o.id)}
        style={style} className={"pointer-events-auto absolute rounded-lg border-2 transition hover:border-white hover:bg-emerald-400/20 focus-visible:outline-4 focus-visible:outline-emerald-700 "+
          (selected===o.id?"border-white bg-emerald-400/20 ring-2 ring-emerald-700":"border-transparent")}>
        <span aria-hidden className="absolute right-0 top-0 rounded-full bg-emerald-800 px-2 text-sm font-bold text-white shadow ring-2 ring-white">+</span>
      </button>;
    })}
    </div>
    <aside aria-label="Nabídky na stránce" aria-live="polite" key={selected}
      className="self-start max-h-[45vh] w-full overflow-y-auto rounded-2xl border border-emerald-100 bg-white p-4 text-sm text-slate-900 shadow-sm lg:sticky lg:top-4 lg:max-h-[75vh]">
      {error ? <p>Nabídky se nepodařilo načíst. Letákem můžeš dál listovat.</p> :
        !offers ? <p>Načítám nabídky…</p> :
        !offers.length ? <p>Na této straně zatím nejsou ověřené nabídky.</p> :
        current ? <>
          <button type="button" className="mb-3 font-semibold text-emerald-800" onClick={()=>select("")}>← Nabídky ({offers.length})</button>
          <h2 className="text-lg font-bold">{current.name}</h2>
          <p>{current.pack}</p>
          <div className="my-3 rounded-xl bg-emerald-50 px-3"><Price item={current}/></div>
          <h3 className="font-bold">V dalších letácích</h3>
          {current.others.length ? current.others.map(p=><Price key={p.store} item={p}/>) :
            <p className="mt-2 text-slate-600">Další ověřenou cenu stejného balení zatím nemáme.</p>}
        </> : <>
          <h2 className="mb-2 text-lg font-bold">Nabídky na straně {page} · {offers.length}</h2>
          {sorted.map(o=><button type="button" key={o.id} className="block w-full border-t border-slate-100 py-3 text-left hover:bg-emerald-50"
            onClick={()=>select(o.id)}>{o.name} {o.pack}<strong className="block text-emerald-800">{money.format(o.price)}{o.card?" s kartou":""}</strong></button>)}
        </>}
    </aside>
  </>;
}
