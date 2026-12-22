export type ProcessingDocument = {
  id:string; retailerId:string; title:string; validFrom:string; validTo:string;
  pageCount:number|null; processedPages:number; candidates:number; approved:number;
  unreviewed:number; quarantine:number; rejected:number; status:string; hasError:boolean;
};

export function summarizeProcessing(documents:ProcessingDocument[], today:string){
  const active=documents.filter(d=>d.validFrom<=today&&d.validTo>=today);
  const empty=()=>({documents:0,candidates:0,approved:0,waiting:0,rejected:0,knownPages:0,processedPages:0,missingPages:0,unknownDocuments:0,attention:0});
  const totals=empty(),retailers=new Map<string,ReturnType<typeof empty>>();
  function add(t:ReturnType<typeof empty>,d:ProcessingDocument){
    t.documents++;
    t.candidates+=d.candidates;
    t.approved+=d.approved;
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
