import type {OfferRow} from "./offerDisplay";
import {getSupabaseAdmin} from "./supabaseAdmin";
import {pdfBox,type PageOffer} from "./leafletPins";
import {evidenceTarget} from "./reviewedLeafletPage";
import {formatStoreDisplayName} from "./storeDisplayName";

type Evidence={
  id:string;leaflet_id:string;retailer_id:string;page_no:number;product_name:string;
  price_sale:number;qty:number;unit:string;starts:string;ends:string;source_bbox:unknown;selection?:string|null;
};
const uuid=/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/;
export function toPin(v:Evidence,today:string):PageOffer|null{
  const box=pdfBox(v.source_bbox);
  if(!box||!uuid.test(v.id)||!uuid.test(v.leaflet_id)||!v.starts||!v.ends||
    v.starts>today||v.ends<today||!(v.price_sale>0)||!(v.qty>0)||!(v.page_no>0))return null;
  const id=evidenceTarget(v.leaflet_id,v.page_no,v.product_name,box,"page-note-"+v.id+"-0",Number(v.price_sale));
  return {id,store:formatStoreDisplayName(v.retailer_id),storeId:v.retailer_id,
    name:v.product_name,page:v.page_no,pack:String(v.qty).replace(".",",")+" "+v.unit+(v.selection?" · "+v.selection:""),
    price:Number(v.price_sale),card:false,until:v.ends,box,others:[]};
}

export async function readEvidence(doc?:string, onFailure?:()=>void):Promise<Evidence[]>{
  try {
    const db=getSupabaseAdmin();
    const result:Evidence[]=[];
    const signal=AbortSignal.timeout(4500);
    for(let offset=0;;offset+=500){
      let query=db.from("catalog_price_evidence_v1").select("id,leaflet_id,retailer_id,page_no,product_name,price_sale,qty,unit,starts,ends,source_bbox,selection");
      if(doc)query=query.eq("leaflet_id",doc);
      const {data,error}=await query.order("id").range(offset,offset+499).abortSignal(signal);
      if(error||!data)throw new Error("evidence unavailable");
      result.push(...data);
      if(data.length<500)return result;
    }
  } catch {
    onFailure?.();
    console.warn("Catalog evidence unavailable");
    return [];
  }
}

export function evidenceOffers(rows:Evidence[],today:string,existing:OfferRow[]):OfferRow[]{
  const offers:OfferRow[]=[];
  const seen=new Set(existing.map(o=>String(o.id)));
  for(const v of rows){
    const pin=toPin(v,today);
    if(!pin||seen.has(pin.id)||existing.some(o=>o.store_id===v.retailer_id &&
      o.extracted_name?.toLowerCase()===v.product_name.toLowerCase() &&
      Number(o.pack_qty??1)*Number(o.pack_unit_qty??1)===Number(v.qty) && o.pack_unit===v.unit))continue;
    seen.add(pin.id);
    const factor=v.unit==="g"||v.unit==="ml"?1000:1;
    const label=v.unit==="g"?"kg":v.unit==="ml"?"l":v.unit==="rolí"?"ks":v.unit;
    offers.push({id:pin.id,store_id:pin.storeId,extracted_name:pin.name,normalized_name:pin.name,
      source_type:"leaflet",leaflet_id:v.leaflet_id,price_total:pin.price,currency:"CZK",
      valid_from:v.starts,valid_to:v.ends,pack_qty:1,pack_unit_qty:Number(v.qty),pack_unit:v.unit,brand:null,category:null,
      unit_price_value:Math.round(100*pin.price*factor/v.qty)/100,unit_price_unit:label,
      review_status:null,review_reason:null,verifiedPack:pin.pack,
      verifiedPath:"/letaky/"+v.leaflet_id+"?strana="+pin.page+"&polozka="+pin.id});
  }
  return offers;
}
