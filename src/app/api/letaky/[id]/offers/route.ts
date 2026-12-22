import {readEvidence,toPin} from "@/lib/catalogEvidence";
import { reviewedPage } from "@/lib/reviewedLeafletPage";
import { resolveOfferImageDecision } from "@/lib/offerImageTrust";
import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabaseAdmin";
import { isLeafletDocumentId } from "@/lib/activeLeaflet";
import { filterPublicOffers } from "@/lib/offerInternalTestFilter";
import { formatStoreDisplayName } from "@/lib/storeDisplayName";
import { resolveOfferPrice } from "@/domain/offers/priceModel";
import type { OfferRow } from "@/lib/offerDisplay";
import { cardRequired, matchKey, packKey, pdfBox, type PageOffer, type PagePrice } from "@/lib/leafletPins";

export const dynamic = "force-dynamic";
const columns = "approved_image_key,id,store_id,extracted_name,normalized_name,brand,pack_qty,pack_unit,pack_unit_qty,multipack_count,comparable_group_key,price_total,price_corrected_total,price_standard,price_after_sale,price_with_loyalty_card,has_loyalty_card_price,price_public_blocked,price_anomaly_flag,price_anomaly_severity,promo_type,valid_from,valid_to,is_active_today,is_future,source_type,review_status,review_reason";

export async function GET(request: Request, { params }: {params: Promise<{id:string}>}) {
  const {id}=await params;
  const all=new URL(request.url).searchParams.get("page")==="all";
  const page=all?1:Number(new URL(request.url).searchParams.get("page"));
  if (!isLeafletDocumentId(id) || !Number.isInteger(page) || page<1 || page>1000)
    return NextResponse.json({error:"invalid_page"},{status:400});
  const unavailable=()=>NextResponse.json({error:"offers_unavailable"},{status:503});
  try {
    const db=getSupabaseAdmin();
    const evidence=readEvidence(id);
    const query=db.from("leaflet_item_candidates")
      .select("approved_offer_id,source_bbox,page_no").eq("leaflet_id",id)
      .eq("status","approved").not("approved_offer_id","is",null).order("page_no");
    const {data:positions,error}=await (all?query.limit(1000):query.eq("page_no",page).limit(100));
    if (error) return unavailable();
    const boxes=new Map<string,number[]|null>();
    const pages=new Map<string,number>();
    for(const pos of positions??[]){
      const key=String(pos.approved_offer_id);
      if(!boxes.has(key)){boxes.set(key,pdfBox(pos.source_bbox));pages.set(key,pos.page_no);}
    }
    const today=new Intl.DateTimeFormat("en-CA",{timeZone:"Europe/Prague"}).format(new Date());
    // Never mix edition-only links with moderated positions on the same page.
    const moderated=new Set((positions??[]).map(p=>Number(p.page_no)));
    const reviewed=reviewedPage(id,today,all?"all":page);
    const extra=reviewed.filter(row=>!moderated.has(row.page??1));
    const byId=new Map(extra.map(row=>[row.id,row]));
    for(const v of await evidence){
      if((!all && v.page_no!==page)||moderated.has(v.page_no))continue;
      const pin=toPin(v,today);
      if(!pin)continue;
      const prior=byId.get(pin.id);
      if(prior?.hint)Object.assign(prior,{price:pin.price,pack:pin.pack,until:pin.until,hint:false});
      else if(!prior){extra.push(pin);byId.set(pin.id,pin);}
    }
    if (!boxes.size) return NextResponse.json(extra);
    // The approved page positions supply the document link. The public view
    // enforces moderation and excludes test data. Its projection omits leaflet_id.
    const active=()=>db.from("offers_visible").select(columns)
      .eq("source_type","leaflet").eq("is_active_today",true);
    function visible(data:unknown) {
      return (filterPublicOffers(data as Record<string,unknown>[]) as unknown as OfferRow[])
        .flatMap(row=>{
          const p=resolveOfferPrice(row,"shopping",today);
          if (row.source_type!=="leaflet" || !["approved","ok","published","live"].includes(row.review_status ?? "") || !p.isPubliclyUsable || p.validityState!=="active" || !p.effectivePrice ||
            !row.store_id || !row.extracted_name?.trim() || !row.valid_to) return [];
          const price:PagePrice={storeId:String(row.store_id),standard:Number(row.price_standard)||undefined,store:formatStoreDisplayName(row.store_id),price:p.effectivePrice,
            card:cardRequired(p.effectivePrice,p.requiresLoyaltyCard,row.price_with_loyalty_card,row.has_loyalty_card_price),until:String(row.valid_to).slice(0,10)};
          return [{row,price,key:matchKey(row)}];
        });
    }
    const ids=[...boxes.keys()];
    const items:ReturnType<typeof visible>=[];
    for(let i=0;i<ids.length;i+=100){
      const primary=await active().in("id",ids.slice(i,i+100));
      if(primary.error) return unavailable();
      items.push(...visible(primary.data??[]));
    }
    const keys=[...new Set(items.filter(v=>v.key && v.row.comparable_group_key && v.row.normalized_name).map(v=>v.row.comparable_group_key!))];
    let comparison:ReturnType<typeof visible>=[];
    if (!all && keys.length) {
      const other=await active().in("comparable_group_key",keys).limit(300);
      if (!other.error) comparison=visible(other.data ?? []);
    }
    const names=[...new Set(items.filter(v=>v.key && (!v.row.comparable_group_key || !v.row.normalized_name))
      .map(v=>v.row.extracted_name!).filter(n=>n.length<=120 && !/["\\]/.test(n)))].slice(0,20);
    if (!all && names.length) {
      const exact=await active().in("extracted_name",names).limit(300);
      if (!exact.error) comparison.push(...visible(exact.data ?? []));
    }
    const offers:PageOffer[]=items.map(({row,price,key})=>{
      const stores=new Map<string,PagePrice>();
      for (const candidate of comparison) {
        const p=candidate.price;
        if (!key || key!==candidate.key || p.store===price.store) continue;
        if ((stores.get(p.store)?.price ?? Infinity)>p.price) stores.set(p.store,p);
      }
      const decision=all?null:resolveOfferImageDecision(row as OfferRow);
      const photo=decision?.source==="approved_product_asset" && decision.confidence==="exact"
        ? decision.displayUrl??undefined : undefined;
      return {...price,photo,page:pages.get(String(row.id)),storeId:String(row.store_id),id:String(row.id),name:row.extracted_name!.trim(),pack:packKey(row),
        box:boxes.get(String(row.id)) ?? null,others:[...stores.values()].sort((a,b)=>a.price-b.price)};
    });
    // Preserve existing OCR navigation targets on partially moderated pages.
    // Never restore a price from a static target on a moderated page.
    const navigation=reviewed.filter(row=>moderated.has(row.page??1) && row.hint && row.box &&
      !offers.some(offer=>offer.page===row.page && offer.box &&
        Math.min(offer.box[2],row.box![2])>Math.max(offer.box[0],row.box![0]) &&
        Math.min(offer.box[3],row.box![3])>Math.max(offer.box[1],row.box![1])));
    return NextResponse.json([...extra, ...offers, ...navigation]);
  } catch { return unavailable(); }
}
