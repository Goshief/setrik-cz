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

/** First-page render target stored next to the PDF, e.g. `lidl/2026-w36.webp`. */
export function preferredGeneratedCoverPath(storagePath: string): string {
  const trimmed = storagePath.replace(/^\/+/, "");
  const prefix = parentPrefix(trimmed);
  const stem = stemName(trimmed);
  return prefix ? `${prefix}/${stem}.webp` : `${stem}.webp`;
}

export function matchCoverCandidate(
  storagePath: string,
  existingNames: Iterable<string>,
): string | null {
  const names = new Set(
    [...existingNames]
      .map((name) => name.replace(/^\/+/, "").trim())
      .filter(Boolean),
  );
  if (names.size === 0) return null;

  for (const candidate of coverCandidatePaths(storagePath)) {
    const base = candidate.split("/").pop() ?? candidate;
    if (names.has(candidate) || names.has(base)) return candidate;
  }
  return null;
}

export type LeafletFileUrlResult =
  | { kind: "ok"; url: string }
  | { kind: "missing" }
  | { kind: "unavailable" }
  | { kind: "error" };

type SignedPathResult =
  | { kind: "ok"; url: string }
  | { kind: "unavailable" }
  | { kind: "error" };

function safeHttpUrl(value: string | null | undefined): string | null {
  return isHttpUrl(value) ? value : null;
}

async function signPath(
  bucket: string,
  path: string,
): Promise<SignedPathResult> {
  if (!getSupabaseServiceRoleKeyFromEnv()) return { kind: "unavailable" };

  let supabase;
  try {
    supabase = getSupabaseAdmin();
  } catch (error) {
    console.error(
      "[letaky] signed url unavailable",
      error instanceof Error ? error.message : "unknown_error",
    );
    return { kind: "unavailable" };
  }

  try {
    const signed = await supabase.storage
      .from(bucket)
      .createSignedUrl(path, LEAFLET_SIGNED_URL_TTL_SECONDS);
    const url = safeHttpUrl(signed.data?.signedUrl);
    if (signed.error || !url) {
      console.error(
        "[letaky] signed url failed",
        signed.error?.message ?? "missing_signed_url",
      );
      return { kind: "error" };
    }
    return { kind: "ok", url };
  } catch (error) {
    console.error(
      "[letaky] signed url failed",
      error instanceof Error ? error.message : "unknown_error",
    );
    return { kind: "error" };
  }
}

/**
 * Prefer a short-lived storage signed URL. Fall back to source_url only when it
 * is a real http(s) document — never javascript: or relative junk.
 */
export async function resolveLeafletFileUrl(
  document: ActiveLeafletDocument,
): Promise<LeafletFileUrlResult> {
  const fallbackUrl = safeHttpUrl(document.sourceUrl);

  if (document.storageBucket && document.storagePath) {
    const signed = await signPath(document.storageBucket, document.storagePath);
    if (signed.kind === "ok") return { kind: "ok", url: signed.url };
    if (fallbackUrl) return { kind: "ok", url: fallbackUrl };
    return signed.kind === "unavailable"
      ? { kind: "unavailable" }
      : { kind: "error" };
  }

  if (fallbackUrl) return { kind: "ok", url: fallbackUrl };
  return { kind: "missing" };
}

async function listCoverFileNames(
  bucket: string,
  storagePath: string,
): Promise<string[] | null> {
  if (!getSupabaseServiceRoleKeyFromEnv()) return null;

  let supabase;
  try {
    supabase = getSupabaseAdmin();
  } catch (error) {
    console.error(
      "[letaky] cover list unavailable",
      error instanceof Error ? error.message : "unknown_error",
    );
    return null;
  }

  const prefix = parentPrefix(storagePath.replace(/^\/+/, ""));
  try {
    const listed = await supabase.storage.from(bucket).list(prefix, { limit: 100 });
    if (listed.error) {
      console.error("[letaky] cover list failed", listed.error.message);
      return null;
    }
    return (listed.data ?? [])
      .map((item) => item.name)
      .filter((name): name is string => Boolean(name));
  } catch (error) {
    console.error(
      "[letaky] cover list failed",
      error instanceof Error ? error.message : "unknown_error",
    );
    return null;
  }
}

export async function findExistingCoverCandidate(
  bucket: string,
  storagePath: string,
): Promise<string | null> {
  const names = await listCoverFileNames(bucket, storagePath);
  if (!names) return null;
  return matchCoverCandidate(storagePath, names);
}

/**
 * Cheap request-time cover lookup: sign an existing image, or the first sibling
 * cover candidate next to a PDF. Never rasterizes a PDF here.
 */
export async function resolveLeafletCoverUrl(
  document: ActiveLeafletDocument,
): Promise<string | null> {
  if (!document.storageBucket || !document.storagePath) return null;

  if (document.mimeKind === "image") {
    const signed = await signPath(document.storageBucket, document.storagePath);
    return signed.kind === "ok" ? signed.url : null;
  }

  const candidate = await findExistingCoverCandidate(
    document.storageBucket,
    document.storagePath,
  );
  if (!candidate) return null;

  const signed = await signPath(document.storageBucket, candidate);
  return signed.kind === "ok" ? signed.url : null;
}
