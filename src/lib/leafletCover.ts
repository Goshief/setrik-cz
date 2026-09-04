import {
  contentTypeForLeaflet,
  matchCoverCandidate,
  preferredGeneratedCoverPath,
} from "@/lib/leafletDocumentAccess";
import { getSupabaseAdmin } from "@/lib/supabaseAdmin";
import { getSupabaseServiceRoleKeyFromEnv } from "@/lib/supabaseEnv";

export type LeafletCoverEnsureReason =
  | "existing"
  | "generated"
  | "unavailable"
  | "failed";

export type EnsureLeafletCoverResult = {
  coverPath: string | null;
  generated: boolean;
  reason: LeafletCoverEnsureReason;
};

export type LeafletCoverStoragePort = {
  listNames: (bucket: string, prefix: string) => Promise<string[] | null>;
  download: (bucket: string, path: string) => Promise<Uint8Array | null>;
  upload: (
    bucket: string,
    path: string,
    body: Uint8Array,
    contentType: string,
  ) => Promise<"ok" | "exists" | "error">;
};

export type LeafletCoverRenderer = (
  pdfBytes: Uint8Array,
) => Promise<Uint8Array | null>;

type SharpLike = {
  (input: Buffer, options?: { density?: number; page?: number }): {
    webp: (options?: { quality?: number }) => {
      toBuffer: () => Promise<Buffer>;
    };
  };
};

function folderPrefix(storagePath: string): string {
  const trimmed = storagePath.replace(/^\/+/, "");
  const idx = trimmed.lastIndexOf("/");
  return idx >= 0 ? trimmed.slice(0, idx) : "";
}

function isPdfPath(storagePath: string): boolean {
  return /\.pdf(?:$|[?#])/i.test(storagePath);
}

async function tryLoadSharpPdfRenderer(): Promise<LeafletCoverRenderer | null> {
  try {
    const spec = "sharp";
    const sharpMod = (await import(spec)) as { default?: SharpLike; sharp?: SharpLike };
    const sharp = sharpMod.default ?? sharpMod.sharp;
    if (typeof sharp !== "function") return null;
    return async (pdfBytes) => {
      const buffer = await sharp(Buffer.from(pdfBytes), {
        density: 96,
        page: 0,
      })
        .webp({ quality: 80 })
        .toBuffer();
      return new Uint8Array(buffer);
    };
  } catch {
    return null;
  }
}

function createSupabaseCoverStorage(): LeafletCoverStoragePort {
  return {
    async listNames(bucket, prefix) {
      if (!getSupabaseServiceRoleKeyFromEnv()) return null;
      try {
        const supabase = getSupabaseAdmin();
        const listed = await supabase.storage.from(bucket).list(prefix, {
          limit: 100,
        });
        if (listed.error) return null;
        return (listed.data ?? [])
          .map((item) => item.name)
          .filter((name): name is string => Boolean(name));
      } catch {
        return null;
      }
    },
    async download(bucket, path) {
      if (!getSupabaseServiceRoleKeyFromEnv()) return null;
      try {
        const supabase = getSupabaseAdmin();
        const downloaded = await supabase.storage.from(bucket).download(path);
        if (downloaded.error || !downloaded.data) return null;
        return new Uint8Array(await downloaded.data.arrayBuffer());
      } catch {
        return null;
      }
    },
    async upload(bucket, path, body, contentType) {
      if (!getSupabaseServiceRoleKeyFromEnv()) return "error";
      try {
        const supabase = getSupabaseAdmin();
        const uploaded = await supabase.storage.from(bucket).upload(path, body, {
          contentType,
          upsert: false,
        });
        if (!uploaded.error) return "ok";
        if (/exist|duplicate|already/i.test(uploaded.error.message)) {
          return "exists";
        }
        return "error";
      } catch {
        return "error";
      }
    },
  };
}

/**
 * Import-time helper: reuse a sibling cover if it already exists, otherwise
 * render PDF page 1 when a renderer (sharp, or a caller-supplied function) is
 * available. Request-time GET /cover must not call this.
 */
export async function ensureLeafletCover(
  input: { bucket: string; storagePath: string },
  options: {
    /** Pass `null` to skip optional sharp/pdf render (tests and hosts without a renderer). */
    renderPage1?: LeafletCoverRenderer | null;
    storage?: LeafletCoverStoragePort;
  } = {},
): Promise<EnsureLeafletCoverResult> {
  const bucket = input.bucket.trim();
  const storagePath = input.storagePath.replace(/^\/+/, "").trim();
  if (!bucket || !storagePath) {
    return { coverPath: null, generated: false, reason: "failed" };
  }

  const storage = options.storage ?? createSupabaseCoverStorage();
  const names = await storage.listNames(bucket, folderPrefix(storagePath));
  if (!names) {
    return { coverPath: null, generated: false, reason: "unavailable" };
  }

  const existing = matchCoverCandidate(storagePath, names);
  if (existing) {
    return { coverPath: existing, generated: false, reason: "existing" };
  }

  if (!isPdfPath(storagePath)) {
    return { coverPath: null, generated: false, reason: "unavailable" };
  }

  const renderer =
    options.renderPage1 === null
      ? null
      : (options.renderPage1 ?? (await tryLoadSharpPdfRenderer()));
  if (!renderer) {
    return { coverPath: null, generated: false, reason: "unavailable" };
  }

  const pdfBytes = await storage.download(bucket, storagePath);
  if (!pdfBytes) {
    return { coverPath: null, generated: false, reason: "failed" };
  }

  let coverBytes: Uint8Array | null;
  try {
    coverBytes = await renderer(pdfBytes);
  } catch {
    return { coverPath: null, generated: false, reason: "failed" };
  }
  if (!coverBytes || coverBytes.byteLength === 0) {
    return { coverPath: null, generated: false, reason: "failed" };
  }

  const coverPath = preferredGeneratedCoverPath(storagePath);
  const uploaded = await storage.upload(
    bucket,
    coverPath,
    coverBytes,
    contentTypeForLeaflet("image", coverPath, coverPath),
  );
  if (uploaded === "error") {
    return { coverPath: null, generated: false, reason: "failed" };
  }
  return {
    coverPath,
    generated: uploaded === "ok",
    reason: uploaded === "ok" ? "generated" : "existing",
  };
}
