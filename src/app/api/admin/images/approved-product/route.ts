import { NextResponse } from "next/server";
import { requireAdminApi } from "@/lib/admin-guard";
import { photoApprovalMetadata, validatedGtin, readApprovedPhotoForGtin } from "@/lib/approvedPhotoReuse";
const headers={"Cache-Control":"private, no-store"};
const error=(message:string,status:number)=>NextResponse.json({error:message},{status,headers});
const path="/api/admin/images/approved-product";
export async function GET(request:Request){
  const guard=await requireAdminApi(path,request);
  if(!guard.ok)return guard.response;
  const ean=validatedGtin(new URL(request.url).searchParams.get("ean"));
  if(!ean)return error("Platný EAN je povinný.",400);
  const photo=await readApprovedPhotoForGtin(guard.supabase,ean);
  return NextResponse.json({ean,photo},{headers});
}
export async function POST(request:Request){
  const guard=await requireAdminApi(path,request);
  if(!guard.ok)return guard.response;
  // This is a staged workflow. No production enablement via the code change.
  if(process.env.SETRIK_APPROVED_PHOTO_REUSE!=="1")return error("Schvalování není aktivované.",503);
  const body=await request.json().catch(()=>null) as Record<string,unknown>|null;
  if(!body||typeof body.productId!=="string"||!body.productId.match(/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i)||body.exactProductConfirmed!==true||body.notLeafletCrop!==true)
    return error("Potvrďte konkrétní identitu produktu a původ fotografie.",400);
  const meta=photoApprovalMetadata({ean:body.ean,reviewer:guard.user.id,key:body.storageKey,license:body.license,sourceUrl:body.sourceUrl,rightsConfirmed:body.rightsConfirmed,sourceKind:body.sourceKind});
  if(!meta)return error("Chybí ověřený EAN, vlastní WebP nebo doklad o oprávnění.",400);
  const db=guard.supabase;
  try{
    const products=await db.from("products").select("id,name").eq("ean",meta.approved_ean).eq("is_active",true).limit(2);
    if(products.error)return error("Registr nelze načíst.",503);
    if(products.data?.length!==1||products.data[0]?.id!==body.productId)return error("EAN není jednoznačně spojen s tímto produktem.",409);
    const bucket=db.storage.from("product-types");
    const file=await bucket.list("",{search:meta.storage_key,limit:10});
    if(file.error||!file.data?.some(row=>row.name===meta.storage_key))return error("Schválený WebP ve vlastním úložišti nebyl nalezen.",409);
    const url=bucket.getPublicUrl(meta.storage_key).data.publicUrl;
    const existing=await db.from("product_images").select("image_url,review_status").eq("product_id",body.productId).eq("is_primary",true).eq("is_active",true).limit(2);
    if(existing.error)return error("Stávající fotografii nelze ověřit.",503);
    if(existing.data?.some(row=>row.review_status==="approved"&&row.image_url!==url))return error("Produkt už má jinou schválenou fotografii.",409);
    const result=await db.from("product_images").upsert({
      product_id:body.productId,image_url:url,alt_text:products.data[0].name,source_type:meta.source_kind==="own"?"manual":"external",
      review_status:"approved",is_primary:true,is_active:true,image_role:"exact",confidence:1,metadata:meta
    },{onConflict:"product_id,image_url"}).select("id").single();
    if(result.error||!result.data)return error("Schválení fotografie se nepodařilo uložit.",503);
    return NextResponse.json({ok:true,id:result.data.id,ean:meta.approved_ean,storageKey:meta.storage_key},{headers});
  }catch{return error("Schválení fotografie se nepodařilo.",503);}
}
