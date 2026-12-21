import type { SupabaseClient } from "@supabase/supabase-js";
import { isGenericProductTypeStorageKey, isTrustedProductTypeStorageKey } from "@/lib/product-types";

export function validatedGtin(value: unknown): string | null {
  if(typeof value !== "string" || !/^(?:\d{8}|\d{12}|\d{13}|\d{14})$/.test(value) || /^0+$/.test(value)) return null;
  let sum=0;
  for(let i=value.length-2,weight=3;i>=0;i--,weight=weight===3?1:3) sum+=Number(value[i])*weight;
  return (10-sum%10)%10===Number(value.at(-1))?value:null;
}

export type PhotoApprovalMetadata = {
  approval_version:"setrik-photo-v1"; approved_ean:string; approved_by:string;
  rights_confirmed:true; source_kind:"own"|"manufacturer_permission"; license:string; source_url:string; storage_key:string;
};
export function photoApprovalMetadata(input: {
  ean:unknown; reviewer:string; key:unknown; license:unknown; sourceUrl:unknown; rightsConfirmed:unknown; sourceKind:unknown;
}): PhotoApprovalMetadata|null {
  const ean=validatedGtin(input.ean);
  const key=typeof input.key==="string"?input.key:"";
  const license=typeof input.license==="string"?input.license.trim():"";
  const sourceUrl=typeof input.sourceUrl==="string"?input.sourceUrl:"";
  if(!ean||!input.reviewer||input.rightsConfirmed!==true||(input.sourceKind!=="own"&&input.sourceKind!=="manufacturer_permission")||!license||license.length>500||
    !/^[a-z0-9][a-z0-9._-]*\.webp$/.test(key)||!isTrustedProductTypeStorageKey(key)||isGenericProductTypeStorageKey(key)||key==="croissant.webp")return null;
  try {
    const url=new URL(sourceUrl);
    if(url.protocol!=="https:"||url.username||url.password||sourceUrl.length>2000||/(^|\.)cenito\.cz$/i.test(url.hostname))return null;
  }catch{return null;}
  return {approval_version:"setrik-photo-v1",approved_ean:ean,approved_by:input.reviewer,rights_confirmed:true,source_kind:input.sourceKind,license,source_url:sourceUrl,storage_key:key};
}
export type ApprovedPhotoRow={image_url:string;image_role:string;review_status:string;is_primary:boolean;is_active:boolean;metadata:unknown};
export function selectApprovedPhoto(ean:string,rows:readonly ApprovedPhotoRow[],publicUrl:(key:string)=>string): {key:string;url:string}|null {
  if(!validatedGtin(ean)||rows.length!==1)return null;
  const row=rows[0]!;
  if(row.image_role!=="exact"||row.review_status!=="approved"||!row.is_primary||!row.is_active||!row.metadata||typeof row.metadata!=="object")return null;
  const m=row.metadata as Record<string,unknown>;
  if(m.approval_version!=="setrik-photo-v1"||m.approved_ean!==ean)return null;
  const confirmed=photoApprovalMetadata({ean,reviewer:typeof m.approved_by==="string"?m.approved_by:"",key:m.storage_key,license:m.license,sourceUrl:m.source_url,rightsConfirmed:m.rights_confirmed,sourceKind:m.source_kind});
  if(!confirmed||row.image_url!==publicUrl(confirmed.storage_key))return null;
  return {key:confirmed.storage_key,url:row.image_url};
}

/** Fail closed: no fuzzy matching, no external URL fetch, no image writes. */
export async function readApprovedPhotoForGtin(db:SupabaseClient,rawGtin:unknown):Promise<{key:string;url:string}|null> {
  const ean=validatedGtin(rawGtin);
  if(!ean)return null;
  try{
    const products=await db.from("products").select("id").eq("ean",ean).eq("is_active",true).limit(2);
    if(products.error||products.data?.length!==1)return null;
    const photos=await db.from("product_images").select("image_url,image_role,review_status,is_primary,is_active,metadata")
      .eq("product_id",products.data[0]!.id).eq("is_active",true).eq("is_primary",true).limit(2);
    if(photos.error)return null;
    const bucket=db.storage.from("product-types");
    const result=selectApprovedPhoto(ean,(photos.data??[]) as ApprovedPhotoRow[],key=>bucket.getPublicUrl(key).data.publicUrl);
    if(!result)return null;
    const object=await bucket.list("",{search:result.key,limit:10});
    return !object.error&&object.data?.some(item=>item.name===result.key)?result:null;
  }catch{return null;}
}
