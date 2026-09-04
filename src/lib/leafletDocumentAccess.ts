import type { ActiveLeafletDocument, LeafletMimeKind } from "@/lib/activeLeaflet";
import { isHttpUrl } from "@/lib/activeLeaflet";
import { getSupabaseAdmin } from "@/lib/supabaseAdmin";
import { getSupabaseServiceRoleKeyFromEnv } from "@/lib/supabaseEnv";

export const LEAFLET_SIGNED_URL_TTL_SECONDS = 120;
const IMAGE_NAMES = [
  "cover.webp",
  "cover.jpg",
  "cover.png",
  "page-1.webp",
  "page-1.jpg",
  "page-1.png",
  "1.webp",
  "1.jpg",
];

function extensionOf(path: string): string {
  const base = path.split("?")[0]?.split("#")[0] ?? "";
  const match = base.toLowerCase().match(/\.([a-z0-9]+)$/);
  return match?.[1] ?? "";
}

export function contentTypeForLeaflet(
  kind: LeafletMimeKind,
  filename: string | null,
  storagePath: string | null,
): string {
  const ext = extensionOf(filename || storagePath || "");
  if (kind === "pdf" || ext === "pdf") return "application/pdf";
  if (ext === "png") return "image/png";
  if (ext === "webp") return "image/webp";
  if (ext === "gif") return "image/gif";
  if (ext === "jpg" || ext === "jpeg") return "image/jpeg";
  if (kind === "image") return "image/jpeg";
  return "application/octet-stream";
}

function parentPrefix(path: string): string {
  const trimmed = path.replace(/^\/+/, "");
  const idx = trimmed.lastIndexOf("/");
  return idx >= 0 ? trimmed.slice(0, idx) : "";
}

function stemName(path: string): string {
  const trimmed = path.replace(/^\/+/, "");
  const name = trimmed.split("/").pop() ?? trimmed;
  return name.replace(/\.[a-z0-9]+$/i, "");
}

export function coverCandidatePaths(storagePath: string): string[] {
  const trimmed = storagePath.replace(/^\/+/, "");
  const prefix = parentPrefix(trimmed);
  const stem = stemName(trimmed);
  const names = [
    `${stem}-cover.webp`,
    `${stem}-cover.jpg`,
    `${stem}.webp`,
    `${stem}.jpg`,
    `${stem}.png`,
    ...IMAGE_NAMES,
  ];
  return names.map((name) => (prefix ? `${prefix}/${name}` : name));
}

async function signPath(
  bucket: string,
  path: string,
): Promise<string | null> {
  if (!getSupabaseServiceRoleKeyFromEnv()) return null;
  try {
    const supabase = getSupabaseAdmin();
    const signed = await supabase.storage
      .from(bucket)
      .createSignedUrl(path, LEAFLET_SIGNED_URL_TTL_SECONDS);
    if (signed.error || !signed.data?.signedUrl) return null;
    return signed.data.signedUrl;
  } catch (error) {
    console.error(
      "[letaky] signed url failed",
      error instanceof Error ? error.message : "unknown_error",
    );
    return null;
  }
}

export async function resolveLeafletFileUrl(
  document: ActiveLeafletDocument,
): Promise<string | null> {
  if (document.storageBucket && document.storagePath) {
    const signed = await signPath(document.storageBucket, document.storagePath);
    if (signed) return signed;
  }
  if (isHttpUrl(document.sourceUrl)) return document.sourceUrl;
  return null;
}

export async function resolveLeafletCoverUrl(
  document: ActiveLeafletDocument,
): Promise<string | null> {
  if (document.mimeKind !== "image" || !document.storageBucket || !document.storagePath) {
    return null;
  }
  return signPath(document.storageBucket, document.storagePath);
}
