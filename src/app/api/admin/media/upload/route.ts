import { createHash } from "node:crypto";
import { NextResponse } from "next/server";
import { requireAdminCapability } from "@/lib/requireAdminCapability";
import { AdminAuditLog, extractRequestMetadata } from "@/lib/admin-audit-logger";
import { createMediaAsset } from "@/lib/offerEditorial";
import { getSupabaseAdmin } from "@/lib/supabaseAdmin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const BUCKET = "product-types";
const MAX_FILE_SIZE = 6 * 1024 * 1024;
const ALLOWED_TYPES = new Set(["image/jpeg", "image/png", "image/webp", "image/gif"]);

function safeBaseName(name: string) {
  const withoutExtension = name.replace(/\.[^.]+$/, "");
  return withoutExtension
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 64) || "obrazek";
}

function extensionFor(file: File) {
  if (file.type === "image/jpeg") return "jpg";
  if (file.type === "image/png") return "png";
  if (file.type === "image/webp") return "webp";
  return "gif";
}

export async function POST(request: Request) {
  const startedAt = Date.now();
  const guard = await requireAdminCapability("/api/admin/media/upload", request, "media.write");
  if (!guard.ok) return guard.response;

  try {
    const form = await request.formData();
    const file = form.get("file");
    if (!(file instanceof File)) {
      return NextResponse.json({ error: "Vyberte obrázek." }, { status: 400 });
    }
    if (!ALLOWED_TYPES.has(file.type)) {
      return NextResponse.json(
        { error: "Podporované formáty jsou JPG, PNG, WebP a GIF." },
        { status: 400 },
      );
    }
    if (file.size <= 0 || file.size > MAX_FILE_SIZE) {
      return NextResponse.json(
        { error: "Obrázek musí mít nejvýše 6 MB." },
        { status: 400 },
      );
    }

    const bytes = Buffer.from(await file.arrayBuffer());
    const checksum = createHash("sha256").update(bytes).digest("hex");
    const storageKey = `admin-media/${Date.now()}-${safeBaseName(file.name)}.${extensionFor(file)}`;
    const supabase = getSupabaseAdmin();
    const uploaded = await supabase.storage.from(BUCKET).upload(storageKey, bytes, {
      contentType: file.type,
      cacheControl: "3600",
      upsert: false,
    });
    if (uploaded.error) {
      return NextResponse.json({ error: "Nahrání obrázku se nezdařilo." }, { status: 502 });
    }

    const publicUrl = supabase.storage.from(BUCKET).getPublicUrl(storageKey).data.publicUrl;
    try {
      const asset = await createMediaAsset({
        assetKey: storageKey,
        fileUrl: publicUrl,
        fileType: file.type,
        checksum,
        actorUserId: guard.user.id,
      });
      await AdminAuditLog.logAccess({
        endpoint: "/api/admin/media/upload",
        method: "POST",
        status: 201,
        correlation_id: guard.correlationId,
        user_id: guard.user.id,
        admin_username: guard.user.email ?? undefined,
        response_ms: Date.now() - startedAt,
        details: { action: "media_upload", asset_id: asset.id, storage_key: storageKey },
        ...extractRequestMetadata(request),
      });
      return NextResponse.json({ ok: true, asset }, { status: 201 });
    } catch (error) {
      await supabase.storage.from(BUCKET).remove([storageKey]);
      throw error;
    }
  } catch {
    return NextResponse.json({ error: "Obrázek se nepodařilo uložit." }, { status: 500 });
  }
}
