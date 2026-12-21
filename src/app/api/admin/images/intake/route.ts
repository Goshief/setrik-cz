import { NextResponse } from "next/server";
import { requireAdminApi } from "@/lib/admin-guard";
import { groupPhotoIntake, type PhotoIntakeRow } from "@/lib/photoIntakeQueue";
import { inferProductTypeImageKey } from "@/lib/product-types";

const PAGE = 500;
const MAX = 10000;
const headers = { "Cache-Control": "private, no-store" };
const chunks = <T,>(values: T[], size: number): T[][] => {
  const result: T[][] = [];
  for (let i=0; i<values.length; i+=size) result.push(values.slice(i,i+size));
  return result;
};
type Candidate = {
 id:string; leaflet_id:string; product_name:string|null; brand:string|null; variant:string|null;
 pack_qty:number|null;pack_unit:string|null;pack_unit_qty:number|null;pack_text:string|null;
 status:string;page_no:number;item_valid_from:string|null;item_valid_to:string|null;
 leaflet_valid_from:string|null;leaflet_valid_to:string|null;approved_offer_id:number|string|null;
};
type Doc = {id:string;retailer_id:string;valid_from:string|null;valid_to:string|null};

export async function GET(request: Request) {
  const guard = await requireAdminApi("/api/admin/images/intake", request);
  if (!guard.ok) return guard.response;
  const db = guard.supabase;
  const today=new Intl.DateTimeFormat("sv-SE",{timeZone:"Europe/Prague",year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date());
  try {
    const candidates: Candidate[]=[];
    for(let offset=0;offset<=MAX;offset+=PAGE){
      const {data,error}=await db.from("leaflet_item_candidates")
        .select("id,leaflet_id,product_name,brand,variant,pack_qty,pack_unit,pack_unit_qty,pack_text,status,page_no,item_valid_from,item_valid_to,leaflet_valid_from,leaflet_valid_to,approved_offer_id")
        .in("status",["approved","unreviewed","quarantine"])
        .or(`item_valid_to.gte.${today},item_valid_to.is.null`)
        .order("id").range(offset,offset+PAGE-1);
      if(error) throw Error("candidate read failed");
      candidates.push(...((data??[]) as unknown as Candidate[]));
      if(candidates.length>MAX) throw Error("candidate scan limit exceeded");
      if((data??[]).length<PAGE) break;
    }
    const docs=new Map<string,Doc>();
    for(const ids of chunks([...new Set(candidates.map(x=>x.leaflet_id))],100)){
      const {data,error}=await db.from("leaflet_documents").select("id,retailer_id,valid_from,valid_to").in("id",ids);
      if(error) throw Error("document read failed");
      for(const row of (data??[]) as unknown as Doc[]) docs.set(row.id,row);
    }
    const active=candidates.filter(c=>{
      const d=docs.get(c.leaflet_id);
      const from=c.item_valid_from??c.leaflet_valid_from??d?.valid_from;
      const to=c.item_valid_to??c.leaflet_valid_to??d?.valid_to;
      return Boolean(d && from && to && from<=today && to>=today);
    });
    const approvedKeys=new Map<string,string>();
    for(const ids of chunks([...new Set(active.map(x=>String(x.approved_offer_id??"")).filter(Boolean))],100)){
      const {data,error}=await db.from("offers_raw").select("id,approved_image_key").in("id",ids);
      if(error) throw Error("approved image read failed");
      for(const row of (data??[]) as {id:number|string;approved_image_key:string|null}[]){
        if(row.approved_image_key) approvedKeys.set(String(row.id),row.approved_image_key);
      }
    }
    const objects=new Set<string>();
    for(let offset=0;offset<=MAX;offset+=PAGE){
      const {data,error}=await db.storage.from("product-types").list("",{limit:PAGE,offset,sortBy:{column:"name",order:"asc"}});
      if(error) throw Error("storage read failed");
      for(const object of data??[]) if(/\.(png|jpe?g|webp)$/i.test(object.name)) objects.add(object.name);
      if((data??[]).length<PAGE) break;
      if(offset===MAX) throw Error("storage scan limit exceeded");
    }
    const ownUrls=new Map([...objects].map(key=>[db.storage.from("product-types").getPublicUrl(key).data.publicUrl,key]));
    // An explicit, current offer override takes precedence over an old image key.
    // Only existing objects from our own storage count as resolved.
    const overrides=new Map<string,string|null>();
    for(const ids of chunks([...new Set(active.map(x=>String(x.approved_offer_id??"")).filter(Boolean))],100)){
      const {data,error}=await db.from("offer_image_overrides").select("offer_id,image_url,hide_image,updated_at")
        .eq("scope","offer").in("offer_id",ids).order("updated_at",{ascending:false});
      if(error) throw Error("override read failed");
      for(const row of (data??[]) as {offer_id:number|string;image_url:string|null;hide_image:boolean}[]){
        const id=String(row.offer_id);
        if(!overrides.has(id)) overrides.set(id,row.hide_image?null:ownUrls.get(row.image_url??"")??null);
      }
    }
    const rows:PhotoIntakeRow[]=active.map(c=>{
      const d=docs.get(c.leaflet_id)!;
      const id=String(c.approved_offer_id??"");
      const key=overrides.has(id)?overrides.get(id)??null:approvedKeys.get(id)??null;
      return {id:c.id,store:d.retailer_id,name:c.product_name,brand:c.brand,variant:c.variant,
        pack_qty:c.pack_qty,pack_unit:c.pack_unit,pack_unit_qty:c.pack_unit_qty,pack_text:c.pack_text,
        status:c.status,page_no:c.page_no,leaflet_id:c.leaflet_id,valid_to:c.item_valid_to??c.leaflet_valid_to??d.valid_to??"",
        approved_image_key:key,has_approved_object:!!key&&objects.has(key),
        approved_offer_id:c.approved_offer_id==null?null:String(c.approved_offer_id)};
    });
    const result=groupPhotoIntake(rows,(name,brand)=>{
      const key=inferProductTypeImageKey(name,brand);
      if(!key)return null;
      const webp=key.replace(/\.png$/i,".webp");
      return objects.has(webp)?webp:objects.has(key)?key:null;
    });
    const params=new URL(request.url).searchParams;
    const search=(params.get("q")??"").trim().slice(0,160).toLocaleLowerCase("cs");
    const filter=params.get("filter")??"all";
    const groups=result.items.filter(x=>x.suggested+x.unmatched>0);
    const matches=groups.filter(x=>(!search||[x.name,x.brand,x.variant,x.pack,...x.stores].join(" ").toLocaleLowerCase("cs").includes(search))
      &&(filter==="all"||(filter==="suggested"&&x.suggested>0)||(filter==="missing"&&x.unmatched>0)||(filter==="approved"&&x.approved>0)));
    const totals=result.items.reduce((a,x)=>({linked:a.linked+x.linked,suggested:a.suggested+x.suggested,unmatched:a.unmatched+x.unmatched,needsReview:a.needsReview+x.needsReview}),{linked:0,suggested:0,unmatched:0,needsReview:0});
    if(params.get("format")==="csv"){
      const cell=(value:unknown)=>'"'+String(value??"").replace(/^[\s=+@-]/,"'$&").replaceAll('"','""')+'"';
      const fields=[["Výrobek","Značka","Varianta","Balení","Obchody","Výskyty","Schválené položky","Čeká na kontrolu","Návrh ilustrace","Bez návrhu","Navržené klíče","Zdrojové stránky"],
        ...matches.map(x=>[x.name,x.brand,x.variant,x.pack,x.stores.join(", "),x.count,x.approved,x.needsReview,x.suggested,x.unmatched,x.suggestions.join(", "),x.refs.join(" | ")])];
      return new Response("\uFEFF"+fields.map(x=>x.map(cell).join(";")).join("\r\n"),{headers:{...headers,"Content-Type":"text/csv; charset=utf-8","Content-Disposition":"attachment; filename=chybejici-fotografie.csv"}});
    }
    const rawPage=Number(params.get("page")??"1");
    const page=Number.isSafeInteger(rawPage)&&rawPage>0?Math.min(rawPage,Math.max(1,Math.ceil(matches.length/50))):1;
    return NextResponse.json({date:today,scanned:result.scanned,unnamed:result.unnamed,groups:groups.length,totals,total:matches.length,page,pageSize:50,items:matches.slice((page-1)*50,page*50)},{headers});
  }catch{
    return NextResponse.json({error:"Frontu fotografií se nepodařilo bezpečně načíst."},{status:503,headers});
  }
}
