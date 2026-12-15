import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabaseAdmin";
import { isLeafletDocumentId } from "@/lib/activeLeaflet";
import { filterPublicOffers } from "@/lib/offerInternalTestFilter";
import { formatStoreDisplayName } from "@/lib/storeDisplayName";
import { resolveOfferPrice } from "@/domain/offers/priceModel";
import type { OfferRow } from "@/lib/offerDisplay";
import { cardRequired, matchKey, packKey, pdfBox, type PageOffer, type PagePrice } from "@/lib/leafletPins";

export const dynamic = "force-dynamic";
const columns = "id,store_id,extracted_name,normalized_name,brand,pack_qty,pack_unit,pack_unit_qty,multipack_count,comparable_group_key,price_total,price_corrected_total,price_standard,price_after_sale,price_with_loyalty_card,has_loyalty_card_price,price_public_blocked,price_anomaly_flag,price_anomaly_severity,promo_type,valid_from,valid_to,is_active_today,is_future,source_type,review_status,review_reason";

export async function GET(request: Request, { params }: {params: Promise<{id:string}>}) {
  const {id}=await params;
  const page=Number(new URL(request.url).searchParams.get("page"));
  if (!isLeafletDocumentId(id) || !Number.isInteger(page) || page<1 || page>1000)
    return NextResponse.json({error:"invalid_page"},{status:400});
  const unavailable=()=>NextResponse.json({error:"offers_unavailable"},{status:503});
  try {
    const db=getSupabaseAdmin();
    const {data:positions,error}=await db.from("leaflet_item_candidates")
      .select("approved_offer_id,source_bbox").eq("leaflet_id",id).eq("page_no",page)
      .eq("status","approved").not("approved_offer_id","is",null).limit(100);
    if (error) return unavailable();
    const boxes=new Map<string,number[]|null>();
    for (const pos of positions ?? []) boxes.set(String(pos.approved_offer_id),pdfBox(pos.source_bbox));
    if (!boxes.size) return NextResponse.json([]);
    const today=new Intl.DateTimeFormat("en-CA",{timeZone:"Europe/Prague"}).format(new Date());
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
          const price:PagePrice={store:formatStoreDisplayName(row.store_id),price:p.effectivePrice,
            card:cardRequired(p.effectivePrice,p.requiresLoyaltyCard,row.price_with_loyalty_card,row.has_loyalty_card_price),until:String(row.valid_to).slice(0,10)};
          return [{row,price,key:matchKey(row)}];
        });
    }
    const primary=await active().in("id",[...boxes.keys()]);
    if (primary.error) return unavailable();
    const items=visible(primary.data ?? []);
    const keys=[...new Set(items.filter(v=>v.key && v.row.comparable_group_key && v.row.normalized_name).map(v=>v.row.comparable_group_key!))];
    let comparison:ReturnType<typeof visible>=[];
    if (keys.length) {
      const other=await active().in("comparable_group_key",keys).limit(300);
      if (!other.error) comparison=visible(other.data ?? []);
    }
    const names=[...new Set(items.filter(v=>v.key && (!v.row.comparable_group_key || !v.row.normalized_name))
      .map(v=>v.row.extracted_name!).filter(n=>n.length<=120 && !/["\\]/.test(n)))].slice(0,20);
    if (names.length) {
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
      return {...price,storeId:String(row.store_id),id:String(row.id),name:row.extracted_name!.trim(),pack:packKey(row),
        box:boxes.get(String(row.id)) ?? null,others:[...stores.values()].sort((a,b)=>a.price-b.price)};
    });
    return NextResponse.json(offers);
  } catch { return unavailable(); }
}
