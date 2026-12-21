import { NextResponse } from "next/server";
import { requireAdminApi } from "@/lib/admin-guard";
import { planIdentityRecovery,type IdentityRecoveryRow } from "@/lib/offerIdentityRecoveryPlan";
const headers={"Cache-Control":"private, no-store"};
const PAGE=500,MAX=10000;
export async function GET(request:Request){
  const guard=await requireAdminApi("/api/admin/offer-identity/recovery",request);
  if(!guard.ok)return guard.response;
  try{
    const rows:IdentityRecoveryRow[]=[];
    for(let offset=0;offset<=MAX;offset+=PAGE){
      const {data,error}=await guard.supabase.from("offers_raw").select("id,extracted_name,store_id,brand,category,pack_qty,pack_unit,pack_unit_qty,price_total,price_after_sale,has_loyalty_card_price,source_type,ingestion_source_type,normalized_name,normalized_name_canonical,brand_canonical,unit_base,unit_base_qty,product_family_key,ean,store_product_id").order("id").range(offset,offset+PAGE-1);
      if(error)throw Error("read failed");
      rows.push(...((data??[]) as IdentityRecoveryRow[]));
      if(rows.length>MAX)throw Error("scan limit");
      if((data??[]).length<PAGE)break;
    }
    const {items,...stats}=planIdentityRecovery(rows);
    const requested=Number(new URL(request.url).searchParams.get("page")??"1");
    const page=Number.isSafeInteger(requested)&&requested>0?Math.min(requested,Math.max(1,Math.ceil(items.length/100))):1;
    return NextResponse.json({readOnly:true,...stats,page,pageSize:100,total:items.length,items:items.slice((page-1)*100,page*100)},{headers});
  }catch{return NextResponse.json({error:"Plán obnovy nebylo možné bezpečně načíst."},{status:503,headers});}
}
