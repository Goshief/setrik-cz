"use client";
import {useEffect,useState} from "react";
import {ADMIN_LEAFLET_RETAILERS} from "@/lib/adminLeafletInput";
import {summarizeProcessing,type ProcessingDocument} from "@/lib/adminLeafletProcessing";
import styles from "./leafletAdmin.module.css";
export type {ProcessingDocument} from "@/lib/adminLeafletProcessing";

const names=new Map<string,string>(ADMIN_LEAFLET_RETAILERS);
const fmt=(n:number)=>n.toLocaleString("cs-CZ");
const states:Record<string,string>={downloaded:"Čeká na čtení",processing:"Probíhá čtení",ready_for_review:"Ke kontrole",completed:"Dokončeno",failed:"Neúplné",unreviewed:"Nezkontrolováno",quarantine:"Karanténa",needs_reread:"Znovu načíst",approved:"Schváleno",rejected:"Zamítnuto"};
export function LeafletProcessingOverview({documents,today,loaded,reload,selected,onSelect}:{documents:ProcessingDocument[]|null;today:string;loaded:boolean;reload:()=>Promise<void>;selected:string|null;onSelect:(id:string|null)=>void}){
  const [refreshing,setRefreshing]=useState(false);
  async function refresh(){setRefreshing(true);try{await reload();}finally{setRefreshing(false);}}
  const summary=documents&&today?summarizeProcessing(documents,today):null;
  return <section className={styles.card} aria-label="Zpracování všech letáků">
    <div className={styles.processingHead}><h2>Zpracování všech letáků</h2><button className={styles.ghost} type="button" disabled={refreshing} onClick={()=>void refresh()}>{refreshing?"Načítám…":"Obnovit"}</button></div>
    {!loaded?<p role="status">Načítám skutečný stav čtečky…</p>:!summary?<p className={styles.error} role="alert">Stav zpracování je nedostupný. Nejde o nulový počet nabídek.</p>:<>
      <p className={styles.note}>Aktuální vydání k {today}. Rozpoznané položky nejsou totéž co schválené nabídky.</p>
      <div className={styles.processingMetrics}>
        {[[summary.totals.documents,"Aktivní letáky"],[summary.totals.candidates,"Rozpoznané položky"],[summary.totals.waiting,"Čeká na kontrolu"],[summary.totals.approved,"Schválené v evidenci"],[summary.totals.activeApproved,"Schválené s dnešní platností"],[summary.totals.quarantine,"Karanténa"],[summary.totals.unreviewed,"Nezkontrolované"],[summary.totals.missingPages,"Nezpracované známé strany"],[summary.totals.unknownDocuments,"Letáky s neznámým počtem stran"]].map(([value,label])=><div key={String(label)} className={styles.processingMetric}><strong>{value===null?"—":fmt(Number(value))}</strong>{label}</div>)}
      </div>
      <div className={styles.tableScroll}><table className={styles.processingTable}><thead><tr><th>Řetězec</th><th>Letáky</th><th>Položky</th><th>Ke kontrole</th><th>Schválené celkem / platné dnes</th><th>Strany</th><th>Nutná pozornost</th></tr></thead><tbody>
      {summary.retailers.map(([id,n])=><tr key={id} data-selected={id===selected}><td><button type="button" aria-pressed={id===selected} onClick={()=>onSelect(id===selected?null:id)}>{names.get(id)??id}</button></td><td>{fmt(n.documents)}</td><td>{fmt(n.candidates)}</td><td>{fmt(n.waiting)}</td><td>{fmt(n.approved)} / {n.activeApproved===null?"—":fmt(n.activeApproved)}</td><td>{n.knownPages?fmt(n.processedPages)+"/"+fmt(n.knownPages):"—"}{n.unknownDocuments? " · "+fmt(n.unknownDocuments)+" let. bez počtu":""}</td><td className={n.attention?styles.processingWarn:undefined}>{n.attention?fmt(n.attention)+" let.":"—"}</td></tr>)}
      </tbody></table></div>
      {documents?.filter(d=>d.validFrom<=today&&d.validTo>=today&&d.sourceIssue).map(d=><p className={styles.processingWarn} key={d.id}><strong>{names.get(d.retailerId)??d.retailerId}:</strong> {d.sourceIssue}</p>)}
      <p className={styles.note}>Kliknutím na řetězec vyfiltruješ jeho vydání níže. Po otevření vydání jsou dostupné jednotlivé rozpoznané nabídky.</p>
    </>}
  </section>;
}
export function ProcessingBadge({document:d}:{document:ProcessingDocument}){
  const attention=d.hasError||d.status==="failed"||d.pageCount===null||d.processedPages<d.pageCount;
  return <div className={styles.processingBadge}><span className={attention?styles.processingWarn:styles.ok}>{states[d.status]??d.status}</span><span>· {fmt(d.candidates)} položek</span><span>· {fmt(d.unreviewed+d.quarantine)} ke kontrole</span><span>· {fmt(d.approved)} schválených</span><span>· {d.pageCount===null?"počet stran neznámý":fmt(d.processedPages)+"/"+fmt(d.pageCount)+" stran"}</span>{d.hasError?<span className={styles.processingWarn}>· {d.sourceIssue??"chyba čtení"}</span>:null}</div>;
}

type Candidate={id:string;page_no:number;product_name:string|null;price_sale:number|null;price_loyalty:number|null;item_valid_from:string|null;item_valid_to:string|null;leaflet_valid_from:string|null;leaflet_valid_to:string|null;status:string;review_reason:string|null};
type CandidatePage={items:Candidate[];count:number;page:number;size:number};
const price=(n:number|null)=>n==null?"—":Number(n).toLocaleString("cs-CZ",{style:"currency",currency:"CZK"});
export function LeafletCandidateList({documentId}:{documentId:string}){
  const [page,setPage]=useState(1),[status,setStatus]=useState("all");
  const [result,setResult]=useState<CandidatePage|null>(null),[error,setError]=useState(false);
  useEffect(()=>{
    const controller=new AbortController();
    fetch("/api/admin/letaky?"+new URLSearchParams({kontrola:documentId,strana:String(page),stav:status}),{credentials:"same-origin",cache:"no-store",signal:controller.signal})
      .then(async r=>{if(!r.ok)throw Error();return await r.json() as CandidatePage})
      .then(r=>{if(!controller.signal.aborted){setResult(r);setError(false);}})
      .catch(()=>{if(!controller.signal.aborted)setError(true);});
    return ()=>controller.abort();
  },[documentId,page,status]);
  function changePage(n:number){setResult(null);setError(false);setPage(n);}
  return <div className={styles.candidates}>
    <h3>Rozpoznané nabídky</h3>
    <label>Stav <select value={status} onChange={e=>{setResult(null);setError(false);setPage(1);setStatus(e.target.value);}}>{["all","unreviewed","quarantine","needs_reread","approved","rejected"].map(s=><option key={s} value={s}>{s==="all"?"Vše":states[s]}</option>)}</select></label>
    {error?<p role="alert" className={styles.error}>Položky se nepodařilo načíst. Zavři a znovu otevři tento přehled.</p>:!result?<p role="status">Načítám…</p>:<>
      <div className={styles.tableScroll}><table className={styles.processingTable}><thead><tr><th>Výrobek</th><th>Str.</th><th>Cena</th><th>Klubová</th><th>Platnost</th><th>Stav</th></tr></thead><tbody>{result.items.map(r=><tr key={r.id}><td>{r.product_name??"Bez názvu"}{r.review_reason?<p className={styles.note}>{r.review_reason}</p>:null}</td><td>{r.page_no}</td><td>{price(r.price_sale)}</td><td>{price(r.price_loyalty)}</td><td>{r.item_valid_from??r.leaflet_valid_from??"—"} – {r.item_valid_to??r.leaflet_valid_to??"—"}</td><td>{states[r.status]??r.status}</td></tr>)}</tbody></table></div>
      {!result.count?<p className={styles.note}>V tomto výběru nejsou rozpoznané položky.</p>:null}
      <div className={styles.candidatePager}><button type="button" disabled={page<=1} onClick={()=>changePage(page-1)}>Předchozí</button><span>{page} / {Math.max(1,Math.ceil(result.count/result.size))} · {fmt(result.count)} položek</span><button type="button" disabled={page*result.size>=result.count} onClick={()=>changePage(page+1)}>Další</button></div>
    </>}
    <p className={styles.note}>Zatím pouze kontrolní náhled; neprovádí schválení ani změnu cen.</p>
  </div>;
}
