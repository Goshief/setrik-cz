import type { OfferRow } from "./offerDisplay";
import editions from "./leafletEditions.json";

// Only checked public flyer pins. Fail closed if a subsequent extraction changes a field.
const checked = [
  ["albert","0785a44e-e087-4872-854b-ab5f55a770ff",7,1,"Vepřová krkovice bez kosti – v celku",7490,"1 kg · max. 5 balení","2026-12-16","2026-12-20"],
  ["albert","0785a44e-e087-4872-854b-ab5f55a770ff",10,1,"Losos čerstvý – filet s kůží",2690,"100 g · max. 10 balení","2026-12-16","2026-12-20"],
  ["albert","0785a44e-e087-4872-854b-ab5f55a770ff",11,1,"Kuřecí prsní a stehenní řízky mix",8990,"1 kg · max. 5 balení","2026-12-16","2026-12-20"],
  ["billa","aa29959c-7be6-453a-aa5a-d708bd6f9781",54,5,"Bílé hrozny",4990,"500 g","2026-12-16","2026-12-24"],
  ["billa","aa29959c-7be6-453a-aa5a-d708bd6f9781",55,5,"Petržel",3990,"1 kg","2026-12-16","2026-12-24"],
  ["kaufland","e88f58b2-307a-48e1-bdc9-648eb4e86c5c",0,1,"Bílé hrozny",4490,"500 g","2026-12-16","2026-12-20"],
  ["penny","4cc78211-75e2-4cf6-a115-d51444d0cdcc",0,1,"Kuřecí prsní řízky",9990,"1 kg","2026-12-16","2026-12-20"],
  ["penny","4cc78211-75e2-4cf6-a115-d51444d0cdcc",1,1,"Vepřová kýta",5990,"1 kg","2026-12-16","2026-12-20"],
  ["penny","4cc78211-75e2-4cf6-a115-d51444d0cdcc",2,1,"Bílé hrozny",4490,"500 g","2026-12-16","2026-12-20"],
] as const;

export function verifiedFlyerOffers(today:string, existing:OfferRow[] = []):OfferRow[] {
  const result:OfferRow[]=[];
  for(const [store,id,pin,page,name,cents,pack,start,end] of checked){
    const doc=editions[store];
    if(doc.id!==id || today<start || today>end || today<doc.start || today>doc.end) continue;
    const row=doc.rows.find(r=>r[0]===pin);
    if(!row || row[1]!==page || row[2]!==name || row[8]!==cents || row[9]!==pack ||
       row[10]!==start || row[11]!==end || row[12]!==false) continue;
    if(existing.some(o=>o.store_id===store && o.extracted_name===name && Number(o.price_total)===cents/100))continue;
    const [qty,unit]=pack.split(" ");
    const key="page-note-"+id+"-"+pin;
    result.push({
      id:key, store_id:store, extracted_name:name, normalized_name:name,
      price_total:cents/100, currency:"CZK", brand:null, category:null,
      valid_from:start, valid_to:end, pack_qty:Number(qty), pack_unit:unit,
      unit_price_value:null, unit_price_unit:null, review_status:null, review_reason:null,
      source_type:"leaflet", leaflet_id:id, verifiedPack:pack,
      verifiedPath:"/letaky/"+id+"?strana="+page+"&polozka="+key,
    });
  }
  return result;
}
