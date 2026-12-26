import type { SupabaseClient } from "@supabase/supabase-js";
import { getDatedRecoveryLeaflets } from "@/lib/leafletsDatedRecovery";
import { ACTIVE_LEAFLET_READ_LIMIT, resolveActiveLeaflets, type ActiveLeaflet } from "@/lib/activeLeaflet";
import { todayYmdInPrague } from "@/lib/pragueDate";
import { getSupabaseAdmin } from "@/lib/supabaseAdmin";

export type ActiveLeafletsLoadResult = { leaflets: ActiveLeaflet[]; unavailable: boolean };

const LEAFLET_COLUMNS = "id,retailer_id,filename,source_url,valid_from,valid_to,page_count,created_at,storage_bucket,storage_path,cover_storage_path,processing_status";

async function readViewerLeafletRows(client: SupabaseClient, todayYmd: string): Promise<unknown[]> {
  // The legacy RPC only returns PDF storage paths. Penny uses an official viewer.
  try {
    const {data,error} = await client.from("leaflet_documents").select(LEAFLET_COLUMNS)
      .eq("retailer_id","penny").like("storage_path","%.html")
      .lte("valid_from",todayYmd).gte("valid_to",todayYmd)
      .not("processing_status","in","(failed,error,rejected,cancelled,canceled,draft,archived)")
      .order("created_at",{ascending:false}).limit(4);
    return !error && Array.isArray(data) ? data.map(row => ({...row,has_stored_document:false})) : [];
  } catch { return []; }
}

async function readActiveLeafletRows(client: SupabaseClient, todayYmd: string): Promise<unknown[] | null> {
  let viewers:unknown[]|null=null;
  try {
    const { data, error } = await client.rpc("get_active_leaflet_documents_with_covers");
    if (!error && Array.isArray(data)) {
      viewers=await readViewerLeafletRows(client,todayYmd);
      if(data.length || typeof client.from!=="function")return [...data,...viewers];
    }
  } catch {}

  // Production safety net: if the RPC is temporarily broken after a schema change,
  // read the exact active-document fields directly instead of taking the whole
  // homepage leaflet section offline.
  try {
    const { data, error } = await client
      .from("leaflet_documents")
      .select(LEAFLET_COLUMNS)
      .lte("valid_from", todayYmd)
      .gte("valid_to", todayYmd)
      .not("storage_path", "is", null)
      .neq("storage_path", "")
      .not("processing_status", "in", "(failed,error,rejected,cancelled,canceled,draft,archived)")
      .order("created_at", { ascending: false })
      .limit(ACTIVE_LEAFLET_READ_LIMIT);
    if (error || !Array.isArray(data)) return viewers?.length?viewers:null;
    return data.map((row) => ({ ...row, has_stored_document: !String(row.storage_path ?? "").endsWith(".html") }));
  } catch {
    return viewers?.length?viewers:null;
  }
}

export async function loadActiveLeaflets(options: { limit?: number; todayYmd?: string; client?: SupabaseClient } = {}): Promise<ActiveLeafletsLoadResult> {
  const limit = Math.max(0, Math.min(ACTIVE_LEAFLET_READ_LIMIT, Math.trunc(options.limit ?? ACTIVE_LEAFLET_READ_LIMIT)));
  if (limit === 0) return { leaflets: [], unavailable: false };
  const todayYmd = options.todayYmd ?? todayYmdInPrague();
  const recovery = (): ActiveLeafletsLoadResult => {
    // An explicitly injected test client must keep its error contract.
    if (options.client) return { leaflets: [], unavailable: true };
    const leaflets = getDatedRecoveryLeaflets(todayYmd, limit);
    return { leaflets, unavailable: leaflets.length === 0 };
  };
  let client: SupabaseClient;
  // This loader runs only in server pages/API routes. Publication and Penny's
  // bounded viewer read require the server role; anonymous writes stay denied.
  try { client = options.client ?? getSupabaseAdmin(); }
  catch { return recovery(); }

  const rows = await readActiveLeafletRows(client, todayYmd);
  if (!rows) return recovery();

  // Public pages only read published metadata. Scheduled catalog jobs in the
  // review app refresh all retailers; a missing source must not start imports
  // on every page refresh or compete with PDF readers for Worker resources.

  return { leaflets: resolveActiveLeaflets(rows, todayYmd, limit), unavailable: false };
}

/** Catalog-only read; keep homepage and existing active API unchanged. */
async function readFuture(today:string):Promise<ActiveLeaflet[]|null>{
  const end = new Date(today + "T00:00:00Z");
  end.setUTCDate(end.getUTCDate()+7);
  try {
    const client = getSupabaseAdmin();
    const {data,error} = await client.from("leaflet_documents").select(LEAFLET_COLUMNS)
      .gt("valid_from",today).lte("valid_from",end.toISOString().slice(0,10))
      .gte("valid_to",today).not("storage_path","is",null).neq("storage_path","")
      .in("processing_status",["downloaded","parsed","published","processing","ready_for_review","partially_reviewed","completed"])
      .order("valid_from",{ascending:true}).limit(ACTIVE_LEAFLET_READ_LIMIT);
    if(error || !Array.isArray(data)) return null;
    const future = data.flatMap(row=>resolveActiveLeaflets([{...row,has_stored_document:!String(row.storage_path).endsWith(".html")}],String(row.valid_from).slice(0,10),1));
    const unique = future.filter((x,i,a)=>a.findIndex(y=>y.id===x.id || (y.retailerId===x.retailerId && y.sourceUrl===x.sourceUrl && y.validFrom===x.validFrom))===i);
    return unique;
  } catch { return null; }
}

// Store only completed public metadata. Worker requests cannot share a live I/O promise.
let snapshot:{day:string;at:number;rows:ActiveLeaflet[]}|undefined;
export async function loadCatalogLeaflets():Promise<ActiveLeafletsLoadResult>{
  const day=todayYmdInPrague();
  const previous=snapshot?.day===day?snapshot:undefined;
  const age=previous?Date.now()-previous.at:Infinity;
  if(previous && age<30000)return {leaflets:previous.rows.slice(),unavailable:false};
  const [current,future]=await Promise.all([loadActiveLeaflets({todayYmd:day}),readFuture(day)]);
  const usable=previous && age<180000?previous.rows:[];
  const active=current.unavailable || !current.leaflets.length?usable.filter(row=>row.validFrom<=day):current.leaflets;
  const upcoming=future??usable.filter(row=>row.validFrom>day);
  const leaflets=[...active,...upcoming.filter(row=>!active.some(a=>a.id===row.id))];
  if(!current.unavailable && future && current.leaflets.length)snapshot={day,at:Date.now(),rows:leaflets.slice()};
  return {leaflets,unavailable:current.unavailable && !leaflets.length};
}
