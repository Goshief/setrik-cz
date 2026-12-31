import hyper from "./albertHyper55.json";
import type { PageOffer } from "./leafletPins";

// Reviewed cover of the 17–20 Dec issue. Top-left PDF points, not canvas pixels.
// These document links are not catalog IDs and stay outside the catalog.
const cover: [string, string, string, number, number[], number?, boolean?, string?][] = [
  ["pistacie", "ALESTO Pistácie", "250 g", 69.90, [9,205,208,420], 119.90, true],
  ["brambory", "Brambory salátové – varný typ A", "5 kg", 49.90, [212,103,400,420], 99.90],
  ["hrozny", "Bílé hrozny stolní bezsemenné", "500 g", 44.90, [402,103,592,420], 69.90],
  ["kofola", "Kofola", "4 × 2,25 l", 89.90, [9,422,208,702]],
  ["losos", "Losos obecný", "100 g · max. 5 balení na nákup", 28.90, [212,422,592,702], undefined, false, "2026-12-24"],
  ["mleko", "PILOS Trvanlivé mléko plnotučné", "1 l · max. 24 ks na nákup", 11.90, [9,704,208,945]],
  ["vejce", "Podestýlková vejce M", "20 ks · max. 3 balení na nákup", 44.90, [212,704,400,945]],
  ["kureci", "Kuřecí prsní řízky", "1 kg · max. 5 balení na nákup", 99.90, [402,704,592,945], undefined, false, "2026-12-24"],
];

function coverPage(id: string, today: string): PageOffer[] {
  if (id !== "46173583-a52c-46b1-9c40-21315df2537a" ||
      today < "2026-12-17" || today > "2026-12-20") return [];
  return cover.map(([key,name,pack,price,[left,top,right,bottom],standard,card=false,until="2026-12-20"]) => ({
    id: "page-note-"+id+"-"+key, name, pack, price, standard, card, until,
    storeId:"lidl", store:"Lidl", page:1, others:[],
    box:[left,1001.82-bottom,right,1001.82-top],
  }));
}

import data from "./leafletEditions.json";
import { getProductTypeImageUrl } from "./product-types";
import type { PagePrice } from "./leafletPins";

// PDF targets are scoped to immutable issue IDs. Only the optional price
// suffix participates in comparisons. OCR-only targets are navigation aids.
type Target=[number,number,string,number,number,number,number,string,number?,string?,string?,string?,boolean?,string[]?];
type Edition={id:string;start:string;end:string;pages:number;rows:Target[]};
const editions={...data,albert55:hyper} as unknown as Record<string,Edition>;
const stores:Record<string,string>={lidl47:"Lidl",penny:"Penny",kaufland:"Kaufland",billa:"Billa",albert:"Albert",albert42:"Albert",albert55:"Albert"};
const index=new Map<string,Target>();
for(const [key,doc] of Object.entries(editions)){
  for(const row of doc.rows)if(row[8])index.set(key+":"+row[0],row);
}
export function editionPages(id:string){
  return Object.values(editions).find(doc=>doc.id===id)?.pages;
}
function targetId(key:string,r:Target){
  const suffix=key==="lidl47"&&r[1]===1?(r[0]===0?"hrozny":"kureci"):String(r[0]);
  return "page-note-"+editions[key].id+"-"+suffix;
}
function price(key:string,r:Target,today:string):PagePrice|null {
  const doc=editions[key];
  if(!r[8]||!r[10]||!r[11]||today<r[10]||today>r[11]||today<doc.start||today>doc.end)return null;
  return {store:stores[key],storeId:key==="lidl47"?"lidl":(key==="albert42"||key==="albert55")?"albert":key,price:r[8]/100,
    card:/Kaufland Card|S Lidl Plus|S aplikací/i.test(r[9]??""),until:r[11],note:r[9]};
}
// Kaufland cover: independently clickable navigation targets, like the Lidl
// reviewed cover. These are deliberately NOT approved priced offers: the
// source screenshot cannot establish all pack sizes and conditions. Each
// target remains a hint until it has its own moderated catalog record.
const kauflandCoverId="2e14c8ea-82d7-4d88-b0a5-b40fdb046c96";
const kauflandCoverHints:readonly [string,string,number,number,number,number][]=[
  // PDF-space coordinates; small price-label targets avoid covering neighbours.
  ["rajcata","Rajčata mini Roma",237,413,292,453],
  ["hrozny","Hrozny bílé bezsemenné",376,413,431,453],
  ["maslo","BOHEMILK Máslo",237,527,293,567],
  ["sunka","Baby šunka",376,555,431,593],
  ["uzene","Uzené vepřové ramínko",516,555,571,593],
  ["eidam","AGRICOL Eidam 30 %",237,697,293,737],
  ["pomazanka","Pomazánka česnekovo-sýrová",376,697,431,737],
  ["chipsy","Lay's Chipsy",516,697,571,737],
];
// Coordinates above are top-down on a 595 × 842 PDF page; convert to
// bottom-up PDF-space rectangles used by PDF.js.
export function kauflandCoverPage(id:string,today:string,page:number|"all"):PageOffer[]{
  if(id!==kauflandCoverId || today<"2026-12-28" || today>"2027-01-05" ||
     (page!==1 && page!=="all"))return [];
  return kauflandCoverHints.map(([key,name,l,t,r,b])=>({
    id:"page-note-"+id+"-"+key,store:"Kaufland",storeId:"kaufland",
    name,page:1,pack:"Ověřit v letáku",price:0,card:false,
    until:"2027-01-05",others:[],box:[l,842-b,r,842-t],hint:true,
  }));
}

export function reviewedPage(id:string,today:string,page:number|"all"=1):PageOffer[]{
  const coverHints=kauflandCoverPage(id,today,page);
  const key=Object.keys(editions).find(k=>editions[k].id===id);
  if(!key)return coverHints;
  const doc=editions[key];
  if(today<doc.start||today>doc.end)return [];
  const result=page===1||page==="all"?[...coverPage(id,today),...coverHints]:[];
  const images:Record<string,string>={brambory:"brambory.webp",losos:"losos.webp",vejce:"vejce.webp"};
  for(const item of result)item.photo=getProductTypeImageUrl(images[item.id.split("-").pop()!])??undefined;
  for(const r of doc.rows){
    if(page!=="all"&&r[1]!==page)continue;
    const own=price(key,r,today);
    const others:PagePrice[]=[];
    if(own)for(const ref of r[13]??[]){
      const other=ref.split(":")[0],row=index.get(ref);
      if(!row||other===key)continue;
      const p=price(other,row,today);
      if(!p||others.some(x=>x.store===p.store))continue;
      others.push({...p,href:"/letaky/"+editions[other].id+"?strana="+row[1]+"&polozka="+targetId(other,row)});
    }
    const photo=getProductTypeImageUrl(r[7])??undefined;
    const pin=targetId(key,r);
    if(key==="lidl47"&&r[1]===1){
      const coverItem=result.find(o=>o.id===pin);
      if(coverItem)Object.assign(coverItem,{others,photo});
      continue;
    }
    result.push({store:stores[key],storeId:key==="lidl47"?"lidl":(key==="albert42"||key==="albert55")?"albert":key,price:0,card:false,until:doc.end,
      ...own,id:pin,photo,others,page:r[1],name:r[2],pack:own?.note??"",note:undefined,
      box:r.slice(3,7) as number[],hint:!own,similar:r[12]});
  }
  return result;
}

export function evidenceTarget(docId:string,page:number,name:string,box:number[],fallback:string,price:number) {
  const key=Object.keys(editions).find(k=>editions[k].id===docId);
  if(!key)return fallback;
  const samePage=editions[key].rows.filter(row=>row[1]===page);
  const known=samePage.find(row=>row[8]===Math.round(price*100) &&
    Math.abs(row[3]-box[0]!)<2 && Math.abs(row[4]-box[1]!)<2);
  if(known)return targetId(key,known);
  const matches=samePage.filter(row=>row[2].toLowerCase()===name.toLowerCase());
  if(matches.length===1)return targetId(key,matches[0]!);
  const close=matches.find(row=>Math.abs(row[3]-box[0]!)<2 && Math.abs(row[4]-box[1]!)<2);
  return close ? targetId(key,close) : fallback;
}
