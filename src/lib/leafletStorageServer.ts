import "server-only";

import { getSupabaseAdmin } from "@/lib/supabaseAdmin";
import { isCurrentlyValidLeaflet, isLeafletDocumentId } from "@/lib/activeLeaflet";
import { todayYmdInPrague } from "@/lib/pragueDate";

export type LeafletStorageTarget = {
  id: string;
  bucket: string;
  path: string;
  filename: string | null;
  pageCount: number | null;
  mimeType: string;
};

function mimeFromPath(path: string): string {
  const lower = path.toLowerCase();
  if (lower.endsWith(".pdf")) return "application/pdf";
  if (lower.endsWith(".webp")) return "image/webp";
  if (lower.endsWith(".png")) return "image/png";
  if (lower.endsWith(".jpg") || lower.endsWith(".jpeg")) return "image/jpeg";
  return "application/octet-stream";
}

export function leafletCoverStoragePath(pdfPath: string): string {
  return pdfPath.replace(/\.pdf$/i, "-cover.webp");
}

export async function loadLeafletStorageTarget(id: string): Promise<LeafletStorageTarget | null> {
  if (!isLeafletDocumentId(id)) return null;
  const admin = getSupabaseAdmin();
  const { data, error } = await admin
    .from("leaflet_documents")
    .select("id,valid_from,valid_to,storage_bucket,storage_path,filename,page_count,processing_status")
    .eq("id", id)
    .maybeSingle();

  if (error) throw new Error(`leaflet_storage_lookup_failed:${error.message}`);
  if (!data) return null;

  const validFrom = String(data.valid_from ?? "");
  const validTo = String(data.valid_to ?? "");
  if (!isCurrentlyValidLeaflet(validFrom, validTo, todayYmdInPrague())) return null;

  const processing = String(data.processing_status ?? "").trim().toLowerCase();
  if (["failed", "error", "rejected", "cancelled", "canceled"].includes(processing)) return null;

  const bucket = String(data.storage_bucket ?? "").trim();
  const path = String(data.storage_path ?? "").trim();
  if (!bucket || !path) return null;

  return {
    id: String(data.id),
    bucket,
    path,
    filename: data.filename ? String(data.filename) : null,
    pageCount: Number.isFinite(Number(data.page_count)) ? Number(data.page_count) : null,
    mimeType: mimeFromPath(path),
  };
}

export async function createLeafletSignedUrl(
  target: LeafletStorageTarget,
  path = target.path,
  expiresInSeconds = 60,
): Promise<string> {
  const admin = getSupabaseAdmin();
  const { data, error } = await admin.storage.from(target.bucket).createSignedUrl(path, expiresInSeconds);
  if (error || !data?.signedUrl) {
    throw new Error(`leaflet_signed_url_failed:${error?.message ?? "missing_url"}`);
  }
  return data.signedUrl;
}
