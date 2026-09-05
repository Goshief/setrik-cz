import { getSupabaseAdmin } from "@/lib/supabaseAdmin";
import { isLeafletDocumentId } from "@/lib/activeLeaflet";

export type LeafletStorageLocation = { bucket: string; path: string; filename: string | null };

export async function loadCurrentLeafletStorageLocation(id: string): Promise<LeafletStorageLocation | null> {
  if (!isLeafletDocumentId(id)) return null;
  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase
    .from("leaflet_documents")
    .select("storage_bucket,storage_path,filename,valid_from,valid_to,processing_status")
    .eq("id", id)
    .maybeSingle();
  if (error || !data) return null;
  const today = new Date().toISOString().slice(0, 10);
  const from = typeof data.valid_from === "string" ? data.valid_from.slice(0,10) : "";
  const to = typeof data.valid_to === "string" ? data.valid_to.slice(0,10) : "";
  const status = String(data.processing_status ?? "").trim().toLowerCase();
  if (!from || !to || today < from || today > to || ["failed","error","rejected","cancelled","canceled"].includes(status)) return null;
  const bucket = String(data.storage_bucket ?? "").trim();
  const path = String(data.storage_path ?? "").trim();
  if (!bucket || !path) return null;
  return { bucket, path, filename: typeof data.filename === "string" ? data.filename : null };
}

export async function createLeafletSignedUrl(location: LeafletStorageLocation, expiresIn = 120): Promise<string | null> {
  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase.storage.from(location.bucket).createSignedUrl(location.path, expiresIn);
  return error ? null : data?.signedUrl ?? null;
}

export function coverPathForPdf(path: string): string {
  return path.replace(/\.pdf$/i, "-cover.webp");
}
