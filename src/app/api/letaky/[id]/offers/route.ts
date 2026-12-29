import { enforcePublicCatalogBudget } from "@/lib/publicCatalogBudget";
import { publicLeafletAccess } from "@/lib/publicLeafletAccess";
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
import { cardRequired, matchKey, matchesModeratedPin, packKey, pdfBox, type PageOffer, type PagePrice } from "@/lib/leafletPins";

export const dynamic = "force-dynamic";
const columns = "approved_image_key,id,store_id,extracted_name,normalized_name,brand,pack_qty,pack_unit,pack_unit_qty,multipack_count,comparable_group_key,price_total,price_corrected_total,price_standard,price_after_sale,price_with_loyalty_card,has_loyalty_card_price,price_public_blocked,price_anomaly_flag,price_anomaly_severity,promo_type,valid_from,valid_to,is_active_today,is_future,source_type,review_status,review_reason";

export async function GET(request: Request, { params }: {params: Promise<{id:string}>}) {
  const {id}=await params;
  const search=new URL(request.url).searchParams;
  const preview=search.get("include_quarantine")==="preview";
  const all=search.get("page")==="all";
  const pageParam=search.get("page");
  const page=all?1:pageParam===null?1:Number(pageParam);
  if (!isLeafletDocumentId(id) || !Number.isInteger(page) || page<1 || page>1000)
    return NextResponse.json({error:"invalid_page"},{status:400});
  const limited = await enforcePublicCatalogBudget(request, "home");
  if (limited) return limited;
  const access = await publicLeafletAccess(id);
  if (access) return access;
  const unavailable=()=>NextResponse.json({error:"offers_unavailable"},{status:503});
  try {
    const db=getSupabaseAdmin();
    const evidence=readEvidence(id);
    const query=db.from("leaflet_item_candidates")
      .select("id,approved_offer_id,source_bbox,page_no,product_name,pack_text,promo_condition,minimum_quantity").eq("leaflet_id",id)
      .eq("status","approved").not("approved_offer_id","is",null).order("page_no");
    const {data:positions,error}=await (all?query.limit(1000):query.eq("page_no",page).limit(100));
    if (error) return unavailable();
    const approvedPositions=positions??[];
    let quarantinePreview:PageOffer[]=[];
    if(preview){
      const pending=db.from("leaflet_item_candidates")
        .select("id,page_no,source_bbox,product_name,pack_text,price_sale")
        .eq("leaflet_id",id).eq("status","quarantine").order("page_no");
      const {data:unverified,error:previewError}=await (all?pending.limit(1000):pending.eq("page_no",page).limit(100));
      if(previewError)return unavailable();
      quarantinePreview=(unverified??[]).flatMap(pos=>{
        const box=pdfBox(pos.source_bbox);
        if(!box)return [];
        const price=Number(pos.price_sale);
        return [{
          id:"quarantine-"+String(pos.id),page:Number(pos.page_no),
          store:"Náhled letáku",storeId:"",name:String(pos.product_name??"").trim()||"Neověřená položka",
          pack:String(pos.pack_text??"").slice(0,120),box,price:Number.isFinite(price)&&price>0?price:0,
          card:false,until:"",others:[],hint:true,reviewStatus:"quarantine" as const
        }];
      });
    }

    const ids=[...new Set(approvedPositions.map(pos=>String(pos.approved_offer_id)))];
    const today=new Intl.DateTimeFormat("en-CA",{timeZone:"Europe/Prague"}).format(new Date());
    // A moderated product supersedes only its own historical target. Leave
    // unrelated navigation targets intact, including on partly reviewed pages.
    const moderated=(positions??[]).map(p=>({page:Number(p.page_no),name:String(p.product_name??""),box:pdfBox(p.source_bbox)}));
    const moderatedIds=new Set((positions??[]).map(p=>String(p.id)));
    const moderatedPages=new Set(moderated.map(p=>p.page));
    const extra=reviewedPage(id,today,all?"all":page)
      .filter(row=>!matchesModeratedPin(row,moderated))
      .map(row=>moderatedPages.has(row.page??1)?{...row,price:0,standard:undefined,card:false,others:[],hint:true}:row);
    const byId=new Map(extra.map(row=>[row.id,row]));
    for(const v of await evidence){
      if((!all && v.page_no!==page)||moderatedIds.has(v.id))continue;
      const pin=toPin(v,today);
      if(!pin||matchesModeratedPin(pin,moderated))continue;
      const prior=byId.get(pin.id);
      if(prior?.hint)Object.assign(prior,{price:pin.price,pack:pin.pack,until:pin.until,hint:false});
      else if(!prior){extra.push(pin);byId.set(pin.id,pin);}
    }
    if (!ids.length) return NextResponse.json([...extra,...quarantinePreview]);
    // The approved page positions supply the document link. The public view
    // enforces moderation and excludes test data. Its projection omits leaflet_id.
    const accessible=()=>db.from("offers_visible").select(columns)
      .eq("source_type","leaflet").or("is_active_today.eq.true,is_future.eq.true");
    function visible(data:unknown) {
      return (filterPublicOffers(data as Record<string,unknown>[]) as unknown as OfferRow[])
        .flatMap(row=>{
          const p=resolveOfferPrice(row,"shopping",today);
          if (row.source_type!=="leaflet" || !["approved","ok","published","live"].includes(row.review_status ?? "") || !p.isPubliclyUsable || (p.validityState!=="active" && p.validityState!=="future") || !p.effectivePrice ||
            !row.store_id || !row.extracted_name?.trim() || !row.valid_to) return [];
          const price:PagePrice={storeId:String(row.store_id),standard:Number(row.price_standard)||undefined,store:formatStoreDisplayName(row.store_id),price:p.effectivePrice,
            card:cardRequired(p.effectivePrice,p.requiresLoyaltyCard,row.price_with_loyalty_card,row.has_loyalty_card_price),until:String(row.valid_to).slice(0,10),note:p.validityState==="future"?`Platí od ${String(row.valid_from).slice(0,10).split("-").reverse().join(". ")}`:undefined};
          return [{row,price,key:matchKey(row)}];
        });
    }
    const items:ReturnType<typeof visible>=[];
    for(let i=0;i<ids.length;i+=100){
      const primary=await accessible().in("id",ids.slice(i,i+100));
      if(primary.error) return unavailable();
      items.push(...visible(primary.data??[]));
    }
    const keys=[...new Set(items.filter(v=>v.key && v.row.comparable_group_key && v.row.normalized_name).map(v=>v.row.comparable_group_key!))];
    let comparison:ReturnType<typeof visible>=[];
    if (!all && keys.length) {
      const other=await accessible().in("comparable_group_key",keys).limit(300);
      if (!other.error) comparison=visible(other.data ?? []);
    }
    const names=[...new Set(items.filter(v=>v.key && (!v.row.comparable_group_key || !v.row.normalized_name))
      .map(v=>v.row.extracted_name!).filter(n=>n.length<=120 && !/["\\]/.test(n)))].slice(0,20);
    if (!all && names.length) {
      const exact=await accessible().in("extracted_name",names).limit(300);
      if (!exact.error) comparison.push(...visible(exact.data ?? []));
    }
    const itemById=new Map(items.map(item=>[String(item.row.id),item]));
    const offers:PageOffer[]=approvedPositions.flatMap(pos=>{
      const item=itemById.get(String(pos.approved_offer_id));
      if(!item)return [];
      const {row,price,key}=item;
      const stores=new Map<string,PagePrice>();
      for (const candidate of comparison) {
        const p=candidate.price;
        if (!key || key!==candidate.key || p.store===price.store) continue;
        if ((stores.get(p.store)?.price ?? Infinity)>p.price) stores.set(p.store,p);
      }
      const decision=all?null:resolveOfferImageDecision(row as OfferRow);
      const photo=decision?.source==="approved_product_asset" && decision.confidence==="exact"
        ? decision.displayUrl??undefined : undefined;
      const condition=typeof pos.promo_condition==="string"?pos.promo_condition.trim().slice(0,300):"";
      const minimum=Number(pos.minimum_quantity);
      const note=[price.note,minimum>1?`Akce při nákupu nejméně ${minimum} kusů/balení.`:"",condition].filter(Boolean).join(" · ")||undefined;
      return [{...price,note,photo,page:Number(pos.page_no),storeId:String(row.store_id),id:String(row.id),name:row.extracted_name!.trim(),pack:packKey(row)||String(pos.pack_text??"").slice(0,120),
        box:pdfBox(pos.source_bbox),others:[...stores.values()].sort((a,b)=>a.price-b.price)}];
    });
    return NextResponse.json([...extra, ...offers, ...quarantinePreview]);
  } catch { return unavailable(); }
}
