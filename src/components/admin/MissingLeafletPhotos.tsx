"use client";
import { useState } from "react";

export function MissingLeafletPhotos(){
  const [rows,setRows]=useState<string[][]>();
  const [error,setError]=useState(false);
  async function load(){
    setError(false);
    try{
      const data=(await import("@/lib/leafletEditions.json")).default;
      const list:string[][]=[];
      for(const [key,doc] of Object.entries(data)){
        for(const row of doc.rows){
          if(!row[7])list.push([String(row[2]),key.replace("lidl47","Lidl"),String(row[1]),doc.end]);
        }
      }
      setRows(list.sort((a,b)=>a[0].localeCompare(b[0],"cs")));
    }catch{setError(true);}
  }
  function download(){
    const csv=[["Výrobek","Obchod","Strana","Konec letáku"],...rows??[]]
      .map(row=>row.map(v=>'"'+v.replace(/^[\s=+@-]/,"'$&").replaceAll('"','""')+'"').join(";")).join("\r\n");
    const a=document.createElement("a");
    a.href=URL.createObjectURL(new Blob(["\uFEFF",csv],{type:"text/csv;charset=utf-8"}));
    a.download="chybejici-fotografie.csv";
    a.click();
    setTimeout(()=>URL.revokeObjectURL(a.href),1000);
  }
  return <details className="rounded-xl border bg-white p-3" onToggle={e=>{if(e.currentTarget.open&&!rows)void load();}}>
    <summary className="cursor-pointer font-bold">Letáky bez přiřazené fotografie · prosinec 2026</summary>
    {error?"Seznam se nepodařilo načíst.":!rows?"Načítám…":<>
      <p>{rows.length} výskytů bez vazby na obrázek. Názvy z PDF mohou obsahovat chyby.</p>
      <button type="button" className="underline" onClick={download}>Stáhnout CSV</button>
      <div className="max-h-72 overflow-auto">{rows.map(([name,store,page],i)=><p key={i}>{name} · {store} · strana {page}</p>)}</div>
    </>}
  </details>;
}
