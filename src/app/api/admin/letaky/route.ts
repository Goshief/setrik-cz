import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { requireAdminCapability } from "@/lib/requireAdminCapability";
import { ADMIN_LEAFLET_UPLOAD_BYTES, parseAdminLeafletInput } from "@/lib/adminLeafletInput";
import { isLeafletDocumentId } from "@/lib/activeLeaflet";
import { todayYmdInPrague } from "@/lib/pragueDate";
import {
  diffLeafletSnapshots,
  leafletSnapshotFromRow,
  normalizeLinkedOfferIds,
  processingStatusForPublication,
  type LeafletChange,
  type LeafletSnapshot,
} from "@/lib/leafletPublication";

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

function dayText(value: unknown): string {
  return typeof value === "string" ? value.slice(0, 10) : "";
}

function withoutP0Columns(row: object): Record<string, unknown> {
  const copy: Record<string, unknown> = { ...row };
  for (const key of ["publication_status", "editorial_summary", "location_label", "linked_offer_ids", "page_assets"]) {
    delete copy[key];
  }
  return copy;
}

function isMissingColumn(error: { message?: string; code?: string } | null): boolean {
  const message = (error?.message ?? "").toLowerCase();
  const code = (error?.code ?? "").toUpperCase();
  return code === "42703" || code === "PGRST204" || message.includes("42703") || message.includes("schema cache") || message.includes("does not exist");
}

function pageExtension(file: File): string {
  if (file.type === "image/png") return "png";
  if (file.type === "image/webp") return "webp";
  return "jpg";
}

function toPublicRow(row: Record<string, unknown>, today: string) {
  const snapshot = leafletSnapshotFromRow(row);
  const validFrom = dayText(row.valid_from) || snapshot.validFrom;
  const validTo = dayText(row.valid_to) || snapshot.validTo;
  if (!snapshot.retailerId || !validFrom || !validTo) return null;
  const id = typeof row.id === "string" ? row.id : "";
  if (!id) return null;
  const visibility = today < validFrom ? "upcoming" : today > validTo ? "expired" : "live";
  return {
    id,
    retailerId: snapshot.retailerId,
    title: snapshot.title,
    validFrom,
    validTo,
    visibility,
    hasCover: row.has_cover === true || Boolean(snapshot.coverPath),
    hasPdfFile: row.has_pdf_file === true || Boolean(snapshot.storagePath),
    sourceUrl: snapshot.sourceUrl,
    publicationStatus: snapshot.publicationStatus,
    summary: snapshot.summary,
    locationLabel: snapshot.locationLabel,
    linkedOfferIds: snapshot.linkedOfferIds,
    pageCount: snapshot.pagePaths.length,
  };
}

async function recordAudit(
  supabase: { from: (table: string) => { insert: (rows: unknown) => PromiseLike<{ error: { message?: string } | null }> } },
  leafletId: string,
  action: string,
  changes: LeafletChange[],
  actor: { id: string; email?: string | null },
): Promise<boolean> {
  if (changes.length === 0) return true;
  const inserted = await supabase.from("leaflet_change_audit").insert(changes.map((change) => ({
    leaflet_id: leafletId,
    action,
    field_group: change.group,
    previous_payload: change.previous,
    next_payload: change.next,
    actor_user_id: actor.id,
    actor_email: actor.email ?? null,
  })));
  return !inserted.error;
}

export async function GET(request: Request) {
  const guard = await requireAdminCapability("/api/admin/letaky", request, "leaflets.write");
  if (!guard.ok) return guard.response;
  const { data, error } = await guard.supabase.rpc("admin_list_leaflet_documents");
  if (error || !Array.isArray(data)) {
    return NextResponse.json({ error: "Letáky se nepodařilo načíst." }, { status: 503 });
  }
  const today = todayYmdInPrague();
  const leaflets = data.flatMap((row) => {
    if (!row || typeof row !== "object") return [];
    const mapped = toPublicRow(row as Record<string, unknown>, today);
    return mapped ? [mapped] : [];
  });
  return NextResponse.json({ leaflets, today, role: guard.role });
}

async function storePages(
  supabase: { storage: { from: (bucket: string) => { upload: (path: string, body: Buffer, options: { contentType: string; upsert: boolean }) => Promise<{ error: { message?: string } | null }> } } },
  retailerId: string,
  leafletId: string,
  files: File[],
  startAt: number,
): Promise<{ paths: string[] } | { error: string }> {
  const paths: string[] = [];
  for (const [offset, file] of files.entries()) {
    if (!isCover(file) || file.size > 4 * 1024 * 1024) {
      return { error: "Stránka musí být JPG, PNG nebo WebP do 4 MB." };
    }
    const storagePath = `admin/${retailerId}/${leafletId}-page-${startAt + offset + 1}.${pageExtension(file)}`;
    const saved = await supabase.storage.from(BUCKET).upload(storagePath, Buffer.from(await file.arrayBuffer()), {
      contentType: file.type,
      upsert: true,
    });
    if (saved.error) return { error: "Stránku letáku se nepodařilo nahrát." };
    paths.push(storagePath);
  }
  return { paths };
}

function filesNamed(form: FormData, name: string): File[] {
  return form.getAll(name).filter((item): item is File => item instanceof File && item.size > 0);
}

export async function POST(request: Request) {
  const guard = await requireAdminCapability("/api/admin/letaky", request, "leaflets.write");
  if (!guard.ok) return guard.response;

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return NextResponse.json({ error: "Formulář se nepodařilo přečíst." }, { status: 400 });
  }

  const pdfFile = filesNamed(form, "pdf")[0] ?? null;
  const coverFile = filesNamed(form, "cover")[0] ?? null;
  const pageFiles = filesNamed(form, "pages");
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
  if (pageFiles.length > 40) return NextResponse.json({ error: "Leták může mít nejvýš 40 stránek." }, { status: 400 });

  const id = randomUUID();
  const storagePath = `admin/${parsed.draft.retailerId}/${id}.pdf`;
  const uploaded: string[] = [];
  if (pdfFile) {
    const saved = await guard.supabase.storage.from(BUCKET).upload(storagePath, Buffer.from(await pdfFile.arrayBuffer()), {
      contentType: "application/pdf",
      upsert: false,
    });
    if (saved.error) return NextResponse.json({ error: "PDF se nepodařilo nahrát do úložiště." }, { status: 502 });
    uploaded.push(storagePath);
  }

  let coverPath: string | null = null;
  if (coverFile) {
    coverPath = `admin/${parsed.draft.retailerId}/${id}-cover.${pageExtension(coverFile)}`;
    const saved = await guard.supabase.storage.from(BUCKET).upload(coverPath, Buffer.from(await coverFile.arrayBuffer()), {
      contentType: coverFile.type,
      upsert: false,
    });
    if (saved.error) {
      if (uploaded.length) await guard.supabase.storage.from(BUCKET).remove(uploaded);
      return NextResponse.json({ error: "Titulku se nepodařilo nahrát." }, { status: 502 });
    }
    uploaded.push(coverPath);
  }

  const pages = await storePages(guard.supabase, parsed.draft.retailerId, id, pageFiles, 0);
  if ("error" in pages) {
    if (uploaded.length) await guard.supabase.storage.from(BUCKET).remove(uploaded);
    return NextResponse.json({ error: pages.error }, { status: 400 });
  }
  uploaded.push(...pages.paths);

  const summary = textField(form, "summary").replace(/\s+/g, " ").trim().slice(0, 2000);
  const locationLabel = textField(form, "locationLabel").replace(/\s+/g, " ").trim().slice(0, 160) || "Celá ČR";
  const linkedOfferIds = normalizeLinkedOfferIds(textField(form, "linkedOfferIds"));
  const nextSnapshot: LeafletSnapshot = {
    title: parsed.draft.title,
    summary,
    locationLabel,
    retailerId: parsed.draft.retailerId,
    validFrom: parsed.draft.validFrom,
    validTo: parsed.draft.validTo,
    publicationStatus: "draft",
    storagePath,
    sourceUrl: parsed.draft.sourceUrl,
    coverPath,
    pagePaths: pages.paths,
    linkedOfferIds,
  };
  const empty: LeafletSnapshot = { ...nextSnapshot, title: "", summary: "", storagePath: null, sourceUrl: null, coverPath: null, pagePaths: [], linkedOfferIds: [] };
  const row = {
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
    processing_status: processingStatusForPublication("draft"),
    notification_status: "disabled",
    publication_status: "draft",
    editorial_summary: summary,
    location_label: locationLabel,
    linked_offer_ids: linkedOfferIds,
    page_assets: pages.paths.map((storagePathItem, index) => ({ pageNo: index + 1, storagePath: storagePathItem })),
    page_count: pages.paths.length,
  };
  let inserted = await guard.supabase.from("leaflet_documents").insert(row);
  let migrationRequired = false;
  if (inserted.error && isMissingColumn(inserted.error)) {
    migrationRequired = true;
    inserted = await guard.supabase.from("leaflet_documents").insert(withoutP0Columns(row));
  }
  if (inserted.error) {
    if (uploaded.length) await guard.supabase.storage.from(BUCKET).remove(uploaded);
    return NextResponse.json({ error: "Leták se nepodařilo zapsat." }, { status: 502 });
  }
  const auditStored = await recordAudit(guard.supabase, id, "create", diffLeafletSnapshots(empty, nextSnapshot), guard.user);

  return NextResponse.json({
    ok: true,
    id,
    title: parsed.draft.title,
    validFrom: parsed.draft.validFrom,
    validTo: parsed.draft.validTo,
    publicationStatus: "draft",
    auditStored,
    migrationRequired,
  }, { status: 201 });
}

export async function PATCH(request: Request) {
  const guard = await requireAdminCapability("/api/admin/letaky", request, "leaflets.write");
  if (!guard.ok) return guard.response;

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return NextResponse.json({ error: "Formulář se nepodařilo přečíst." }, { status: 400 });
  }

  const id = textField(form, "id");
  if (!isLeafletDocumentId(id)) return NextResponse.json({ error: "Neplatný leták." }, { status: 400 });

  const existingResult = await guard.supabase.rpc("admin_get_leaflet_document", { target: id });
  const existingRows = Array.isArray(existingResult.data) ? existingResult.data : [];
  const existing = existingRows[0] as Record<string, unknown> | undefined;
  if (existingResult.error || !existing) {
    return NextResponse.json({ error: "Leták už v administraci není." }, { status: 404 });
  }
  const before = leafletSnapshotFromRow(existing);

  const pdfFile = filesNamed(form, "pdf")[0] ?? null;
  const coverFile = filesNamed(form, "cover")[0] ?? null;
  const pageFiles = filesNamed(form, "pages");
  const parsed = parseAdminLeafletInput({
    retailerId: textField(form, "retailerId"),
    title: textField(form, "title"),
    validFrom: textField(form, "validFrom"),
    validTo: textField(form, "validTo"),
    pdfUrl: textField(form, "pdfUrl"),
    hasPdfFile: Boolean(pdfFile),
    keepExistingPdf: true,
  });
  if (!parsed.ok) return NextResponse.json({ error: parsed.error }, { status: 400 });
  if (pdfFile && (!isPdf(pdfFile) || pdfFile.size > ADMIN_LEAFLET_UPLOAD_BYTES)) {
    return NextResponse.json({ error: "PDF musí být soubor .pdf do 40 MB." }, { status: 400 });
  }
  if (coverFile && (!isCover(coverFile) || coverFile.size > 2 * 1024 * 1024)) {
    return NextResponse.json({ error: "Titulka musí být JPG, PNG nebo WebP do 2 MB." }, { status: 400 });
  }

  let storagePath = before.storagePath;
  let sourceUrl = before.sourceUrl;
  let coverPath = before.coverPath;
  if (pdfFile) {
    const nextPath = `admin/${parsed.draft.retailerId}/${id}-${Date.now()}.pdf`;
    const saved = await guard.supabase.storage.from(BUCKET).upload(nextPath, Buffer.from(await pdfFile.arrayBuffer()), {
      contentType: "application/pdf",
      upsert: false,
    });
    if (saved.error) return NextResponse.json({ error: "PDF se nepodařilo nahrát do úložiště." }, { status: 502 });
    storagePath = nextPath;
  }
  if (parsed.draft.sourceUrl) sourceUrl = parsed.draft.sourceUrl;
  if (coverFile) {
    const nextCover = `admin/${parsed.draft.retailerId}/${id}-cover-${Date.now()}.${pageExtension(coverFile)}`;
    const saved = await guard.supabase.storage.from(BUCKET).upload(nextCover, Buffer.from(await coverFile.arrayBuffer()), {
      contentType: coverFile.type,
      upsert: false,
    });
    if (saved.error) return NextResponse.json({ error: "Titulku se nepodařilo nahrát." }, { status: 502 });
    coverPath = nextCover;
  }
  const pages = await storePages(guard.supabase, parsed.draft.retailerId, id, pageFiles, before.pagePaths.length);
  if ("error" in pages) return NextResponse.json({ error: pages.error }, { status: 400 });

  const summary = textField(form, "summary").replace(/\s+/g, " ").trim().slice(0, 2000);
  const locationLabel = textField(form, "locationLabel").replace(/\s+/g, " ").trim().slice(0, 160) || before.locationLabel;
  const linkedOfferIds = form.has("linkedOfferIds")
    ? normalizeLinkedOfferIds(textField(form, "linkedOfferIds"))
    : before.linkedOfferIds;
  const pagePaths = [...before.pagePaths, ...pages.paths];
  const after: LeafletSnapshot = {
    ...before,
    title: parsed.draft.title,
    summary,
    locationLabel,
    retailerId: parsed.draft.retailerId,
    validFrom: parsed.draft.validFrom,
    validTo: parsed.draft.validTo,
    storagePath,
    sourceUrl,
    coverPath,
    pagePaths,
    linkedOfferIds,
  };
  const update = {
    retailer_id: after.retailerId,
    filename: parsed.draft.filename,
    source_url: after.sourceUrl,
    storage_path: after.storagePath,
    cover_storage_path: after.coverPath,
    valid_from: after.validFrom,
    valid_to: after.validTo,
    processing_status: processingStatusForPublication(after.publicationStatus),
    editorial_summary: after.summary,
    location_label: after.locationLabel,
    linked_offer_ids: after.linkedOfferIds,
    page_assets: pagePaths.map((item, index) => ({ pageNo: index + 1, storagePath: item })),
    page_count: pagePaths.length,
  };
  let updated = await guard.supabase.from("leaflet_documents").update(update).eq("id", id);
  let migrationRequired = false;
  if (updated.error && isMissingColumn(updated.error)) {
    migrationRequired = true;
    updated = await guard.supabase.from("leaflet_documents").update(withoutP0Columns(update)).eq("id", id);
  }
  if (updated.error) return NextResponse.json({ error: "Leták se nepodařilo upravit." }, { status: 502 });
  const auditStored = await recordAudit(guard.supabase, id, "update", diffLeafletSnapshots(before, after), guard.user);

  return NextResponse.json({
    ok: true,
    id,
    title: after.title,
    validFrom: after.validFrom,
    validTo: after.validTo,
    publicationStatus: after.publicationStatus,
    auditStored,
    migrationRequired,
  });
}

export async function DELETE(request: Request) {
  const guard = await requireAdminCapability("/api/admin/letaky", request, "leaflets.write");
  if (!guard.ok) return guard.response;
  const id = new URL(request.url).searchParams.get("id") ?? "";
  if (!isLeafletDocumentId(id)) {
    return NextResponse.json({ error: "Neplatný leták." }, { status: 400 });
  }
  const existingResult = await guard.supabase.rpc("admin_get_leaflet_document", { target: id });
  const existing = Array.isArray(existingResult.data) ? existingResult.data[0] as Record<string, unknown> | undefined : undefined;
  if (existing) {
    const snapshot = leafletSnapshotFromRow(existing);
    if (snapshot.publicationStatus === "active" || snapshot.publicationStatus === "scheduled") {
      return NextResponse.json({ error: "Aktivní leták nejdřív stáhněte z webu. Smazat jde koncept, kontrolu nebo archiv." }, { status: 409 });
    }
  }
  const { error } = await guard.supabase.from("leaflet_documents").delete().eq("id", id);
  if (error) return NextResponse.json({ error: "Leták se nepodařilo smazat." }, { status: 502 });
  return NextResponse.json({ ok: true });
}
