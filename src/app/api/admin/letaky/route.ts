import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { requireAdminApi } from "@/lib/admin-guard";
import { ADMIN_LEAFLET_UPLOAD_BYTES, parseAdminLeafletInput } from "@/lib/adminLeafletInput";
import { isLeafletDocumentId } from "@/lib/activeLeaflet";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const BUCKET = "leaflet-intake";

function textField(form: FormData, name: string): string {
  const value = form.get(name);
  return typeof value === "string" ? value : "";
}

function isPdf(file: File): boolean {
  const type = file.type.toLowerCase();
  return file.name.toLowerCase().endsWith(".pdf") && (type === "" || type === "application/pdf" || type === "application/octet-stream");
}

function isCover(file: File): boolean {
  return file.type === "image/jpeg" || file.type === "image/png" || file.type === "image/webp";
}

export async function GET(request: Request) {
  const guard = await requireAdminApi("/api/admin/letaky", request);
  if (!guard.ok) return guard.response;
  const { data, error } = await guard.supabase.rpc("get_active_leaflet_documents");
  if (error || !Array.isArray(data)) {
    return NextResponse.json({ error: "Aktuální letáky se nepodařilo načíst." }, { status: 503 });
  }
  return NextResponse.json({ leaflets: data });
}

export async function POST(request: Request) {
  const guard = await requireAdminApi("/api/admin/letaky", request);
  if (!guard.ok) return guard.response;

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return NextResponse.json({ error: "Formulář se nepodařilo přečíst." }, { status: 400 });
  }

  const pdf = form.get("pdf");
  const cover = form.get("cover");
  const pdfFile = pdf instanceof File && pdf.size > 0 ? pdf : null;
  const coverFile = cover instanceof File && cover.size > 0 ? cover : null;
  const parsed = parseAdminLeafletInput({
    retailerId: textField(form, "retailerId"),
    title: textField(form, "title"),
    validFrom: textField(form, "validFrom"),
    validTo: textField(form, "validTo"),
    pdfUrl: textField(form, "pdfUrl"),
    hasPdfFile: Boolean(pdfFile),
  });
  if (!parsed.ok) return NextResponse.json({ error: parsed.error }, { status: 400 });
  if (pdfFile && (!isPdf(pdfFile) || pdfFile.size > ADMIN_LEAFLET_UPLOAD_BYTES)) {
    return NextResponse.json({ error: "PDF musí být soubor .pdf do 40 MB." }, { status: 400 });
  }
  if (coverFile && (!isCover(coverFile) || coverFile.size > 2 * 1024 * 1024)) {
    return NextResponse.json({ error: "Titulka musí být JPG, PNG nebo WebP do 2 MB." }, { status: 400 });
  }

  const id = randomUUID();
  const storagePath = `admin/${parsed.draft.retailerId}/${id}.pdf`;
  const uploaded: string[] = [];
  if (pdfFile) {
    const bytes = Buffer.from(await pdfFile.arrayBuffer());
    const saved = await guard.supabase.storage.from(BUCKET).upload(storagePath, bytes, {
      contentType: "application/pdf",
      upsert: false,
    });
    if (saved.error) {
      return NextResponse.json({ error: "PDF se nepodařilo nahrát do úložiště." }, { status: 502 });
    }
    uploaded.push(storagePath);
  }

  let coverPath: string | null = null;
  if (coverFile) {
    const extension = coverFile.type === "image/png" ? "png" : coverFile.type === "image/webp" ? "webp" : "jpg";
    coverPath = `admin/${parsed.draft.retailerId}/${id}-cover.${extension}`;
    const bytes = Buffer.from(await coverFile.arrayBuffer());
    const saved = await guard.supabase.storage.from(BUCKET).upload(coverPath, bytes, {
      contentType: coverFile.type,
      upsert: false,
    });
    if (saved.error) {
      if (uploaded.length) await guard.supabase.storage.from(BUCKET).remove(uploaded);
      return NextResponse.json({ error: "Titulku se nepodařilo nahrát." }, { status: 502 });
    }
    uploaded.push(coverPath);
  }

  const { error } = await guard.supabase.from("leaflet_documents").insert({
    id,
    retailer_id: parsed.draft.retailerId,
    storage_bucket: BUCKET,
    storage_path: storagePath,
    filename: parsed.draft.filename,
    source_url: parsed.draft.sourceUrl,
    internal_leaflet_key: `admin:${id}`,
    valid_from: parsed.draft.validFrom,
    valid_to: parsed.draft.validTo,
    cover_storage_path: coverPath,
    processing_status: "downloaded",
    notification_status: "disabled",
  });
  if (error) {
    if (uploaded.length) await guard.supabase.storage.from(BUCKET).remove(uploaded);
    return NextResponse.json({ error: "Leták se nepodařilo zapsat." }, { status: 502 });
  }

  return NextResponse.json({
    ok: true,
    id,
    title: parsed.draft.title,
    validFrom: parsed.draft.validFrom,
    validTo: parsed.draft.validTo,
  }, { status: 201 });
}

export async function DELETE(request: Request) {
  const guard = await requireAdminApi("/api/admin/letaky", request);
  if (!guard.ok) return guard.response;
  const id = new URL(request.url).searchParams.get("id") ?? "";
  if (!isLeafletDocumentId(id)) {
    return NextResponse.json({ error: "Neplatný leták." }, { status: 400 });
  }
  const { data, error } = await guard.supabase
    .from("leaflet_documents")
    .delete()
    .eq("id", id)
    .select("storage_bucket,storage_path,cover_storage_path");
  if (error) return NextResponse.json({ error: "Leták se nepodařilo smazat." }, { status: 502 });
  const row = Array.isArray(data) ? data[0] : null;
  const paths = [row?.storage_path, row?.cover_storage_path].filter((path): path is string => typeof path === "string" && path.length > 0 && !path.startsWith("http"));
  if (row?.storage_bucket && paths.length) {
    await guard.supabase.storage.from(row.storage_bucket).remove(paths);
  }
  return NextResponse.json({ ok: true });
}
