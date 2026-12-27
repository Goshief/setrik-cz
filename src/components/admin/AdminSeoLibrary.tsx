"use client";
import {useEffect,useMemo,useState} from "react";
import Link from "next/link";
import {aliasKey,type AliasKind} from "@/lib/seoAliasRules";
import styles from "./AdminCmsPanel.module.css";
type Target={kind:AliasKind;slug:string;name:string;path:string};
type Index={targets:Target[];counts:{products:number;offers:number;aliases:number}};
type Details={aliases:{id:string;alias:string;created_at:string;updated_at:string}[];variants:{name:string;path:string}[];history:{id:string;operation:string;alias:string;changed_at:string}[]};
const endpoint="/api/admin/seo-library";
const targetKey=(t:Target)=>t.kind+":"+t.slug;
async function api<T>(url:string,body?:Record<string,unknown>):Promise<T>{
 const res=await fetch(url,{cache:"no-store",...(body?{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body)}:{})});
 const data=await res.json().catch(()=>null);
 if(!res.ok||!data)throw new Error(data?.error??"Operace se nezdařila.");
 return data as T;
}
const primary="rounded-lg bg-green-700 px-4 py-2 font-semibold text-white disabled:opacity-50";
export function AdminSeoLibrary(){
 const [index,setIndex]=useState<Index|null>(null),[search,setSearch]=useState(""),[selected,setSelected]=useState("");
 const [details,setDetails]=useState<{key:string;data:Details}|null>(null),[prompt,setPrompt]=useState(""),[draft,setDraft]=useState(""),[manual,setManual]=useState("");
 const [editId,setEditId]=useState<string|null>(null),[editText,setEditText]=useState(""),[busy,setBusy]=useState(false),[status,setStatus]=useState(""),[error,setError]=useState(""),[revision,setRevision]=useState(0);
 useEffect(()=>{let live=true;api<Index>(endpoint).then(data=>{if(!live)return;setIndex(data);const initial=data.targets.find(t=>t.kind==="family"&&t.slug==="tatarska-omacka")??data.targets[0];if(initial)setSelected(old=>old||targetKey(initial));}).catch(e=>{if(live)setError(e.message);});return()=>{live=false;};},[revision]);
 const target=index?.targets.find(t=>targetKey(t)===selected),kind=target?.kind,slug=target?.slug;
 useEffect(()=>{if(!kind||!slug)return;let live=true;api<Details>(endpoint+"?kind="+encodeURIComponent(kind)+"&slug="+encodeURIComponent(slug)).then(data=>{if(live)setDetails({key:kind+":"+slug,data});}).catch(e=>{if(live)setError(e.message);});return()=>{live=false;};},[kind,slug,revision]);
 const current=details?.key===selected?details.data:null;
 const filtered=useMemo(()=>{const key=aliasKey(search);return(index?.targets??[]).filter(t=>targetKey(t)===selected||!key||aliasKey(t.name).includes(key));},[index,search,selected]);
 function choose(value:string){setSelected(value);setDraft("");setManual("");setPrompt("");setEditId(null);setStatus("");setError("");}
 async function send(action:string,extra:Record<string,unknown>){
  if(!target||busy)return;setBusy(true);setError("");setStatus("");
  try{
   const data=await api<{saved?:number;suggestions?:string[]}>(endpoint,{kind:target.kind,slug:target.slug,action,...extra});
   if(action==="generate"){setDraft((data.suggestions??[]).join("\n"));setStatus(data.suggestions?.length?"Návrh připraven. Uprav jej a potvrď zápis.":"AI nenašla další aliasy.");}
   else{setRevision(n=>n+1);setStatus(action==="delete"?"Alias odstraněn.":action==="edit"?"Alias upraven.":`Uloženo nových aliasů: ${data.saved??0}.`);if(extra.inputSource==="manual")setManual("");if(extra.inputSource==="generated")setDraft("");if(action==="edit")setEditId(null);}
  }catch(e){setError(e instanceof Error?e.message:"Operace se nezdařila.");}finally{setBusy(false);}
 }
 return <section className={styles.workspace} id="seo-knihovna">
  <div className={styles.sectionHeading}><div><h2>SEO knihovna a aliasy</h2><p>Správa trvalých veřejných produktů, variant a alternativních názvů.</p></div><Link href="/sitemap.xml" target="_blank">Sitemap</Link></div>
  {index&&<div className="grid gap-3 sm:grid-cols-3">{[["SEO produkty",index.counts.products],["Letákové nabídky",index.counts.offers],["Produktové aliasy",index.counts.aliases]].map(([label,count])=><article key={label} className={styles.metric}><span>{label}</span><strong>{count}</strong></article>)}</div>}
  {!index&&!error&&<p role="status">Načítám knihovnu…</p>}
  <div className="my-4 grid gap-3 sm:grid-cols-2">
   <label className="grid gap-1"><span>Vyhledat produkt nebo skupinu</span><input disabled={busy} value={search} onChange={e=>setSearch(e.target.value)} placeholder="Např. tatarská omáčka"/></label>
   <label className="grid gap-1"><span>Vybraná SEO stránka</span><select disabled={busy||!index} value={selected} onChange={e=>choose(e.target.value)}>{!index&&<option value="">Načítám…</option>}{filtered.map(t=><option key={targetKey(t)} value={targetKey(t)}>{t.kind==="family"?"Skupina: ":"Produkt: "}{t.name}</option>)}</select></label>
  </div>
  {target&&<>
   <p className="mb-4"><Link href={target.path} target="_blank">Otevřít veřejnou stránku: {target.name}</Link></p>
   <div className="grid gap-4 lg:grid-cols-2">
    <div className="rounded-xl border p-4 grid gap-3">
     <h3 className="font-semibold">AI generátor aliasů</h3>
     <label className="grid gap-1"><span>Pokyn pro AI</span><textarea rows={3} maxLength={600} disabled={busy} value={prompt} onChange={e=>setPrompt(e.target.value)} placeholder="Vytvoř běžné alternativní názvy pro tento produkt."/></label>
     <button type="button" className={primary} disabled={busy||!prompt.trim()} onClick={()=>void send("generate",{prompt})}>Generovat pomocí AI</button>
     <label className="grid gap-1"><span>Náhled návrhů (každý alias na samostatném řádku)</span><textarea rows={5} maxLength={2500} disabled={busy} value={draft} onChange={e=>setDraft(e.target.value)} placeholder="Zde se zobrazí návrhy. Můžeš je upravit."/></label>
     <button type="button" className={primary} disabled={busy||!draft.trim()||!current} onClick={()=>void send("save",{aliases:draft.split(/\r?\n/).map(x=>x.trim()).filter(Boolean),inputSource:"generated"})}>Zapsat vygenerované do databáze</button>
    </div>
    <div className="rounded-xl border p-4 grid gap-3 content-start">
     <h3 className="font-semibold">Ruční přidání aliasu</h3>
     <label className="grid gap-1"><span>Alternativní název</span><input maxLength={120} value={manual} disabled={busy} onChange={e=>setManual(e.target.value)} placeholder="Např. tatarka"/></label>
     <button type="button" className={primary} disabled={busy||!manual.trim()||!current} onClick={()=>void send("save",{aliases:[manual],inputSource:"manual"})}>Přidat ručně do databáze</button>
     <p>Aliasy doplňují tuto stránku. Nevytvářejí duplicitní adresy ani neověřené produkty.</p>
    </div>
   </div>
   {busy&&<p role="status" className="my-3">Zpracovávám požadavek…</p>}
   {status&&<p role="status" className="my-3 text-green-800">{status}</p>}
   {!current&&!error&&<p role="status">Načítám aliasy a varianty…</p>}
   {current&&<div className="my-4 grid gap-4">
    <div className="rounded-xl border p-4"><h3 className="font-semibold">Uložené aliasy ({current.aliases.length})</h3>{!current.aliases.length&&<p>Zatím žádné uložené aliasy.</p>}
    <ul className="divide-y">{current.aliases.map(a=><li key={a.id} className="flex flex-wrap items-center gap-2 py-2">{editId===a.id?<><input aria-label="Upravit alias" value={editText} maxLength={120} onChange={e=>setEditText(e.target.value)} disabled={busy}/><button type="button" disabled={busy||!editText.trim()} onClick={()=>void send("edit",{id:a.id,aliases:[editText]})}>Uložit</button><button type="button" disabled={busy} onClick={()=>setEditId(null)}>Zrušit</button></>:<><span className="flex-1">{a.alias}</span><button type="button" className="underline" disabled={busy} onClick={()=>{setEditId(a.id);setEditText(a.alias);}}>Upravit</button><button type="button" className="underline" disabled={busy} onClick={()=>{if(window.confirm("Odstranit tento alias?"))void send("delete",{id:a.id});}}>Odstranit</button></>}</li>)}</ul></div>
    <div className="rounded-xl border p-4"><h3 className="font-semibold">Skutečné varianty v katalogu ({current.variants.length})</h3><ul className="grid gap-1 sm:grid-cols-2">{current.variants.map(v=><li key={v.path}><Link href={v.path} target="_blank">{v.name}</Link></li>)}</ul></div>
    <details className="rounded-xl border p-4"><summary className="font-semibold">Historie změn</summary><ul className="divide-y">{current.history.map(h=><li key={h.id} className="py-2">{h.operation==="INSERT"?"Přidáno":h.operation==="UPDATE"?"Upraveno":"Odstraněno"}: {h.alias} · {new Date(h.changed_at).toLocaleString("cs-CZ")}</li>)}</ul>{!current.history.length&&<p>Zatím bez změn.</p>}</details>
   </div>}
  </>}
  {error&&<p role="alert" className="my-3 text-red-700">{error} <button type="button" className="underline" onClick={()=>{setError("");setRevision(n=>n+1);}}>Zkusit znovu</button></p>}
 </section>;
}
