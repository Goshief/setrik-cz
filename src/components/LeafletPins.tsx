"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useShoppingList } from "@/hooks/useShoppingList";
import { recipeFor, leafletLink, pinStyle, type PageOffer, type PagePrice, type PageViewport } from "@/lib/leafletPins";

const money=new Intl.NumberFormat("cs-CZ",{style:"currency",currency:"CZK"});
function Price({item}:{item:PagePrice}) {
  return <div className="flex items-center justify-between gap-2 py-2">
    <span>{item.store}<small className="block text-slate-600">do {item.until.split("-").reverse().join(". ")}</small></span>
    <span className="text-right font-bold text-emerald-900">{money.format(item.price)}
      {item.card && <small className="block text-amber-800">S kartou</small>}</span>
  </div>;
}

function Actions({item,page}:{item:PageOffer;page:number}) {
  const {entries,addEntry,loading}=useShoppingList();
  const added=entries.some(e=>e.offerId===item.id);
  const [copied,mark]=useState("");
  const recipe=recipeFor(item.name);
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
      <button disabled={loading} type="button" className="rounded-xl bg-emerald-800 p-3 font-bold text-white" onClick={()=>addEntry({
        type:"product",label:[item.name,item.pack].filter(Boolean).join(" "),offerId:item.id,
        storeId:item.storeId,storeName:item.store,nameHint:item.name.slice(0,120),price:item.price,
      })}>+ Přidat do nákupního seznamu</button>}
    <button type="button" className="rounded-xl border border-emerald-700 p-2 text-emerald-900" onClick={share}>Sdílet nabídku</button>
    {copied && <span className="break-all select-all">{copied}</span>}
    {recipe && <details className="rounded-xl bg-amber-50 p-3"><summary className="cursor-pointer font-bold">Recept · {recipe[0]}</summary><p className="mt-2">{recipe[1]}</p></details>}
  </div>;
}

export function LeafletPins({id,page,view,listOnly}:{id:string;page:number;view:PageViewport;listOnly:boolean}) {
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
        if (!controller.signal.aborted) {
          setOffers(data);
          const query=new URLSearchParams(window.location.search);
          if (Number(query.get("strana"))===page) select(query.get("polozka") ?? "");
        }
      }).catch(()=>{if (!controller.signal.aborted) setError(true);});
    return ()=>controller.abort();
  },[id,page]);
  const current=offers?.find(o=>o.id===selected);
  const sorted=[...(offers ?? [])].sort((a,b)=>(a.box && b.box ? b.box[3]-a.box[3] : Number(!!b.box)-Number(!!a.box)));
  return <>
    {!listOnly && <div style={{aspectRatio: view.width+" / "+view.height}} className="pointer-events-none relative col-start-1 row-start-1 w-full self-start">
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
    </div>}
    <aside aria-label="Nabídky na stránce" aria-live="polite" key={selected} ref={node=>{
        if (node && current && !listOnly && window.innerWidth<1024 && node.getBoundingClientRect().top>window.innerHeight*0.65)
          node.scrollIntoView({block:"start"});
      }}
      className={listOnly ? "mx-auto max-w-2xl bg-white p-4" : "self-start max-h-[45vh] w-full overflow-y-auto rounded-2xl border border-emerald-100 bg-white p-4 text-sm text-slate-900 shadow-sm lg:sticky lg:top-4 lg:max-h-[75vh]"}>
      {error ? <p>Nabídky se nepodařilo načíst. Letákem můžeš dál listovat.</p> :
        !offers ? <p>Načítám nabídky…</p> :
        !offers.length ? <p>Na této straně zatím nejsou ověřené nabídky.</p> :
        current ? <>
          <button type="button" className="mb-3 font-semibold text-emerald-800" onClick={()=>select("")}>← Nabídky ({offers.length})</button>
          <h2 className="text-lg font-bold">{current.name}</h2>
          <p>{current.pack}</p>
          <div className="my-3 rounded-xl bg-emerald-50 px-3"><Price item={current}/></div>
          <Actions key={current.id} item={current} page={page}/>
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
