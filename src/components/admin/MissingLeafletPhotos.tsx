"use client";
import { useState } from "react";

type Group = {name:string;brand:string;variant:string;pack:string;count:number;approved:number;needsReview:number;linked:number;suggested:number;unmatched:number;stores:string[];suggestions:string[];offerIds:string[];refs:string[]};
type Queue = {date:string;scanned:number;unnamed:number;groups:number;total:number;page:number;pageSize:number;items:Group[];totals:{linked:number;suggested:number;unmatched:number;needsReview:number}};
export function MissingLeafletPhotos(){
  const [data,setData]=useState<Queue|null>(null);
  const [q,setQ]=useState("");
  const [filter,setFilter]=useState("all");
  const [applied,setApplied]=useState({q:"",filter:"all"});
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState("");
  function params(nextPage:number,query=q,status=filter){
    return new URLSearchParams({page:String(nextPage),q:query,filter:status});
  }
  async function load(nextPage=1,query=q,status=filter){
    if(busy)return;
    setBusy(true);setError("");
    try{
      const response=await fetch("/api/admin/images/intake?"+params(nextPage,query,status),{credentials:"same-origin",cache:"no-store"});
      if(!response.ok)throw Error("Frontu se nepodařilo načíst. Zkontrolujte přihlášení a zkuste znovu.");
      const json=await response.json() as Queue;
      if(!Array.isArray(json.items))throw Error("Neočekávaná odpověď serveru.");
      setData(json);setApplied({q:query,filter:status});
    }catch(e){setError(e instanceof Error?e.message:"Chyba načítání.");}
    finally{setBusy(false);}
  }
  return <details className="rounded-xl border bg-white p-3" onToggle={e=>{if(e.currentTarget.open&&!data&&!busy)void load();}}>
    <summary className="cursor-pointer font-bold">Živá fronta chybějících fotografií</summary>
    <div className="mt-3 grid gap-3">
      <form className="flex flex-wrap gap-2" onSubmit={e=>{e.preventDefault();void load();}}>
        <input aria-label="Hledat výrobek ve frontě" value={q} onChange={e=>setQ(e.target.value)} placeholder="Název, značka nebo obchod" className="min-w-0 flex-1 rounded border p-2"/>
        <select aria-label="Stav fotografie" value={filter} onChange={e=>setFilter(e.target.value)} className="rounded border p-2">
          <option value="all">Všechny nevyřešené</option><option value="suggested">Má návrh ilustrace</option><option value="missing">Bez návrhu</option><option value="approved">Schválená nabídka</option>
        </select>
        <button type="submit" disabled={busy} className="rounded border px-3 py-2">Použít filtr</button>
      </form>
      {busy&&<p role="status">Načítám aktuální údaje…</p>}
      {error&&<p role="alert" className="text-red-700">{error} <button type="button" className="underline" disabled={busy} onClick={()=>void load()}>Zkusit znovu</button></p>}
      {data&&<>
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
          {[["Skupiny k řešení",data.groups],["Návrhy vlastní ilustrace – výskyty",data.totals.suggested],["Bez návrhu – výskyty",data.totals.unmatched],["Bez názvu – OCR",data.unnamed]].map(([label,n])=>
            <div key={label} className="rounded border p-2"><strong className="block text-lg">{n}</strong>{label}</div>)}
        </div>
        <p className="text-sm">Platnost k {data.date}. Návrh neznamená schválenou fotografii. Položky bez názvu patří do kontroly OCR.</p>
        <a className="underline" href={"/api/admin/images/intake?"+new URLSearchParams({...applied,format:"csv"})}>Stáhnout filtrované CSV</a>
        <p role="status">{data.total} skupin v aktuálním výběru</p>
        {data.items.length===0?<p>Žádné nevyřešené skupiny v tomto výběru.</p>:<div className="grid max-h-[34rem] gap-2 overflow-auto">
          {data.items.map((row,index)=><article key={JSON.stringify([row.name,row.brand,row.variant,row.pack,index])} className="rounded border p-3">
            <strong>{row.name}</strong> <span className="text-sm">{[row.brand,row.variant,row.pack].filter(Boolean).join(" · ")}</span>
            <p className="text-sm">{row.stores.join(", ")} · {row.count} výskytů · {row.needsReview} čeká na kontrolu</p>
            <p className="text-sm">{row.suggestions.length?`Kandidát vlastní ilustrace: ${row.suggestions.join(", ")}`:"Zatím bez návrhu vlastní ilustrace."}</p>
            {row.offerIds.length>0?<a className="underline" href={`/admin/images?offerId=${encodeURIComponent(row.offerIds[0]!)}`}>Otevřít schválenou nabídku k výběru obrázku ({row.offerIds.length} k řešení)</a>:<p className="text-sm text-slate-600">Nejdřív přiřadit schválenou produktovou identitu.</p>}
          </article>)}
        </div>}
        <div className="flex items-center justify-between gap-2">
          <button type="button" disabled={busy||data.page<=1} onClick={()=>void load(data.page-1,applied.q,applied.filter)}>Předchozí</button>
          <span>Strana {data.page} z {Math.max(1,Math.ceil(data.total/data.pageSize))}</span>
          <button type="button" disabled={busy||data.page*data.pageSize>=data.total} onClick={()=>void load(data.page+1,applied.q,applied.filter)}>Další</button>
        </div>
      </>}
    </div>
  </details>;
}
