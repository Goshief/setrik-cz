import { allowedCoverSource, allowedPdfSource, allowedViewerSource } from "@/lib/leafletSourcePolicy";
import { isActionLeaflet } from "@/lib/actionLeafletPolicy";
import type { OfficialLeafletDraft } from "@/lib/officialLeafletCatalog";
const CATALOG_API = "https://leaflet-review-app.vercel.app/api/leaflet-catalog";
const RETAILERS = new Set(["albert","billa","globus","kaufland","lidl","penny","rossmann","tesco","teta"]);
function ymd(value: unknown): value is string {
  if(typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(value+"T00:00:00Z");
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0,10)===value;
}
/** Validate the service response before it can become public catalog metadata. */
export function parseCatalogBridge(retailerId: string, payload: unknown, today: string): OfficialLeafletDraft[] {
  if(!RETAILERS.has(retailerId)||!ymd(today)||!payload||typeof payload!=="object")return [];
  const result=payload as Record<string,unknown>;
  if(result.ok!==true||result.retailer!==retailerId||!Array.isArray(result.leaflets))return [];
  const drafts:OfficialLeafletDraft[]=[];
  for(const raw of result.leaflets.slice(0,4)){
    if(!raw||typeof raw!=="object")continue;
    const row=raw as Record<string,unknown>;
    if(row.retailerId!==retailerId||typeof row.filename!=="string"||!isActionLeaflet(retailerId,row.filename))continue;
    if(!ymd(row.validFrom)||!ymd(row.validTo)||row.validFrom>today||row.validTo<today||row.validFrom>row.validTo)continue;
    const viewer=retailerId==="penny"&&row.kind==="viewer";
    const source=viewer?allowedViewerSource(row.sourceUrl):allowedPdfSource(row.sourceUrl);
    if(!source||typeof row.internalLeafletKey!=="string")continue;
    const match=new RegExp(`^catalog:${retailerId}:([a-f0-9]{24})$`).exec(row.internalLeafletKey);
    if(!match)continue;
    const extension=viewer?"html":"pdf";
    const cover=allowedCoverSource(row.coverUrl);
    drafts.push({retailerId,internalLeafletKey:row.internalLeafletKey,storagePath:`${retailerId}/remote-catalog-${match[1]}.${extension}`,filename:row.filename,sourceUrl:source.toString(),coverUrl:cover?.toString()??null,validFrom:row.validFrom,validTo:row.validTo});
  }
  return drafts;
}
export async function readCatalogBridge(retailerId:string,today:string,fetchImpl:typeof fetch=fetch):Promise<OfficialLeafletDraft[]>{
  if(!RETAILERS.has(retailerId))return [];
  try{
    // workerd accepts manual/follow only; non-2xx below also rejects redirects.
    const response=await fetchImpl(`${CATALOG_API}?retailer=${encodeURIComponent(retailerId)}`,{redirect:"manual",cache:"no-store",signal:AbortSignal.timeout(55000),headers:{accept:"application/json"}});
    if(!response.ok)throw new Error(`catalog_http_${response.status}`);
    const raw=await response.text(); if(raw.length>65536)throw new Error("catalog_response_too_large");
    return parseCatalogBridge(retailerId,JSON.parse(raw) as unknown,today);
  }catch(error){console.warn(`[letaky] ${retailerId} catalog unavailable:`,error instanceof Error?error.message:"unknown");return [];}
}
