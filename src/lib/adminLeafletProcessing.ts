export type ProcessingDocument = {
  id:string; retailerId:string; title:string; validFrom:string; validTo:string;
  pageCount:number|null; processedPages:number; candidates:number; approved:number;
  unreviewed:number; quarantine:number; rejected:number; status:string; hasError:boolean; sourceIssue?:string|null; activeApproved?:number|null;
};

export function summarizeProcessing(documents:ProcessingDocument[], today:string){
  const active=documents.filter(d=>d.validFrom<=today&&d.validTo>=today);
  const empty=()=>({documents:0,candidates:0,approved:0,activeApproved:0 as number|null,waiting:0,unreviewed:0,quarantine:0,rejected:0,knownPages:0,processedPages:0,missingPages:0,unknownDocuments:0,attention:0});
  const totals=empty(),retailers=new Map<string,ReturnType<typeof empty>>();
  function add(t:ReturnType<typeof empty>,d:ProcessingDocument){
    t.documents++;
    t.candidates+=d.candidates;
    t.approved+=d.approved;
    t.activeApproved=t.activeApproved===null||d.activeApproved==null?null:t.activeApproved+d.activeApproved;
    t.unreviewed+=d.unreviewed;t.quarantine+=d.quarantine;
    t.waiting+=d.unreviewed+d.quarantine;
    t.rejected+=d.rejected;
    if(d.pageCount===null){t.unknownDocuments++;}
    else {
      t.knownPages+=d.pageCount;
      t.processedPages+=Math.min(d.pageCount,d.processedPages);
      t.missingPages+=Math.max(0,d.pageCount-d.processedPages);
    }
    if(d.hasError||d.status==="failed"||d.pageCount===null||d.processedPages<d.pageCount)t.attention++;
  }
  for(const d of active){
    const t=retailers.get(d.retailerId)??empty();
    add(t,d);add(totals,d);retailers.set(d.retailerId,t);
  }
  return {totals,retailers:[...retailers.entries()].sort(([a],[b])=>a.localeCompare(b,"cs"))};
}

// Expose the structured page mismatch, never a raw backend error or secret.
export function safeSourceIssue(error:unknown):string|null{
 if(typeof error!=="string")return null;
 const m=error.match(/^Kontrola zdroje \d{2}\.\d{2}\.\d{4}: původní záznam (\d{1,4}) stran, aktuální PDF (\d{1,4}) stran\./);
 return m?("Zdrojový PDF má "+Number(m[2])+" stran, evidováno "+Number(m[1])+". Nutné ověřit vydání a znovu načíst."):null;
}
