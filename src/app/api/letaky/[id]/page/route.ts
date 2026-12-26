import { publicLeafletAccess } from "@/lib/publicLeafletAccess";
import { getSupabaseAdmin } from "@/lib/supabaseAdmin";
import { isLeafletDocumentId } from "@/lib/activeLeaflet";
import { loadLeafletDocumentForDelivery } from "@/lib/leafletDocumentRead";

export async function GET(request:Request,{params}:{params:Promise<{id:string}>}){
  const {id}=await params;
  const n=Number(new URL(request.url).searchParams.get("n"));
  if(!isLeafletDocumentId(id)||!Number.isInteger(n)||n<1||n>250)return new Response(null,{status:400});
  const access = await publicLeafletAccess(id);
  if (access) return access;
  const db=getSupabaseAdmin();
  const doc=await loadLeafletDocumentForDelivery(db,id);
  const today=new Intl.DateTimeFormat("en-CA",{timeZone:"Europe/Prague"}).format(new Date());
  if(!doc?.storage_path?.startsWith("lidl/remote-catalog-") || !doc.valid_to || doc.valid_to<today)
    return new Response(null,{status:404});
  const {data,error}=await db.storage.from("leaflet-intake").download("lidl/reader-v2/"+id+"/"+n+".jpg");
  if(error||!data)return new Response(null,{status:404});
  return new Response(data,{headers:{"Content-Type":"image/jpeg","Cache-Control":"private, max-age=600","X-Content-Type-Options":"nosniff"}});
}
