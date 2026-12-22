import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { requireAdminApi } from "@/lib/admin-guard";
import { ADMIN_LEAFLET_UPLOAD_BYTES, parseAdminLeafletInput } from "@/lib/adminLeafletInput";
import { isLeafletDocumentId } from "@/lib/activeLeaflet";
import {safeSourceIssue} from "@/lib/adminLeafletProcessing";
import { todayYmdInPrague } from "@/lib/pragueDate";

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

type LeafletVisibility = "live" | "upcoming" | "expired";

function visibilityFor(today: string, validFrom: string, validTo: string): LeafletVisibility {
  if (today < validFrom) return "upcoming";
  if (today > validTo) return "expired";
  return "live";
}

function dayText(value: unknown): string {
  return typeof value === "string" ? value.slice(0, 10) : "";
}

export async function GET(request: Request) {
  const guard = await requireAdminApi("/api/admin/letaky", request);
  if (!guard.ok) return guard.response;
  const params = new URL(request.url).searchParams;
  const candidateLeaflet = params.get("kontrola");
  if (candidateLeaflet !== null) {
    if (!isLeafletDocumentId(candidateLeaflet)) return NextResponse.json({error:"Neplatný leták."},{status:400});
    const page = Number(params.get("strana") ?? "1");
    if (!Number.isSafeInteger(page) || page < 1 || page > 10000) return NextResponse.json({error:"Neplatná strana seznamu."},{status:400});
    const status = params.get("stav") ?? "all";
    if (!["all","unreviewed","quarantine","needs_reread","approved","rejected"].includes(status)) return NextResponse.json({error:"Neplatný stav."},{status:400});
    const size = 50;
    let query = guard.supabase.from("leaflet_item_candidates")
      .select("id,page_no,product_name,price_sale,price_loyalty,item_valid_from,item_valid_to,leaflet_valid_from,leaflet_valid_to,status,review_reason",{count:"exact"})
      .eq("leaflet_id",candidateLeaflet);
    if(status !== "all") query = query.eq("status",status);
    const {data:items,count,error} = await query.order("page_no").order("id").range((page-1)*size,page*size-1);
    if (error || count === null) return NextResponse.json({error:"Položky se nepodařilo načíst."},{status:503});
    return NextResponse.json({items:items??[],count,page,size},{headers:{"Cache-Control":"private, no-store"}});
  }
  const today = todayYmdInPrague();
  const [listResult, processingResult] = await Promise.all([
    guard.supabase.rpc("admin_list_leaflet_documents"),
    guard.supabase.from("leaflet_documents")
      .select("id,retailer_id,filename,valid_from,valid_to,page_count,processed_pages,candidate_count,approved_count,unreviewed_count,quarantine_count,rejected_count,processing_status,processing_error")
      .gte("valid_to",today).order("retailer_id").order("id").limit(1000),
  ]);
  const {data,error} = listResult;
  if (error || !Array.isArray(data)) {
    return NextResponse.json({ error: "Letáky se nepodařilo načíst." }, { status: 503 });
  }
  const leaflets = data.flatMap((row) => {
    if (!row || typeof row !== "object") return [];
    const item = row as Record<string, unknown>;
    const id = typeof item.id === "string" ? item.id : "";
    const retailerId = typeof item.retailer_id === "string" ? item.retailer_id : "";
    const validFrom = dayText(item.valid_from);
    const validTo = dayText(item.valid_to);
    if (!id || !retailerId || !validFrom || !validTo) return [];
    const filename = typeof item.filename === "string" ? item.filename : "";
    return [{
      id,
      retailerId,
      title: filename.replace(/\.pdf$/i, "") || "Leták",
      validFrom,
      validTo,
      visibility: visibilityFor(today, validFrom, validTo),
      hasCover: item.has_cover === true,
      hasPdfFile: item.has_pdf_file === true,
      sourceUrl: typeof item.source_url === "string" ? item.source_url : null,
    }];
  });
  const activeDocs=(processingResult.data??[]).filter(row=>dayText(row.valid_from)<=today&&dayText(row.valid_to)>=today);
  const activeIds=activeDocs.map(row=>String(row.id));
  const approvedResult=activeIds.length?await guard.supabase.from("leaflet_item_candidates").select("leaflet_id,item_valid_from,item_valid_to,leaflet_valid_from,leaflet_valid_to",{count:"exact"}).eq("status","approved").in("leaflet_id",activeIds).limit(1000):null;
  const approvedComplete=approvedResult!==null&&!approvedResult.error&&approvedResult.count!==null&&approvedResult.data?.length===approvedResult.count;
  const activeApprovedById=new Map<string,number>();
  if(approvedComplete){for(const c of approvedResult!.data??[]){const d=activeDocs.find(x=>String(x.id)===String(c.leaflet_id));if(!d)continue;const from=dayText(c.item_valid_from??c.leaflet_valid_from??d.valid_from),to=dayText(c.item_valid_to??c.leaflet_valid_to??d.valid_to);if(from&&to&&from<=today&&to>=today)activeApprovedById.set(String(c.leaflet_id),(activeApprovedById.get(String(c.leaflet_id))??0)+1);}}
  const processing = processingResult.error || !processingResult.data || processingResult.data.length >= 1000 ? null : processingResult.data.map(row => ({
    id: String(row.id), retailerId: String(row.retailer_id), title: String(row.filename??"Leták"),
    validFrom: dayText(row.valid_from), validTo: dayText(row.valid_to),
    pageCount: row.page_count == null ? null : Number(row.page_count), processedPages: Number(row.processed_pages??0),
    candidates: Number(row.candidate_count??0), approved: Number(row.approved_count??0),
    unreviewed: Number(row.unreviewed_count??0), quarantine: Number(row.quarantine_count??0),
    rejected: Number(row.rejected_count??0), status: String(row.processing_status??"unknown"),
    hasError: Boolean(row.processing_error), sourceIssue:safeSourceIssue(row.processing_error),
    activeApproved: approvedComplete&&activeIds.includes(String(row.id))?(activeApprovedById.get(String(row.id))??0):null,
  }));
  return NextResponse.json({ leaflets, today, processing },{headers:{"Cache-Control":"private, no-store"}});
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

export async function PATCH(request: Request) {
  const guard = await requireAdminApi("/api/admin/letaky", request);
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
  const existing = existingRows[0] as {
    storage_bucket?: string | null;
    storage_path?: string | null;
    cover_storage_path?: string | null;
    source_url?: string | null;
  } | undefined;
  if (existingResult.error || !existing) {
    return NextResponse.json({ error: "Leták už v administraci není." }, { status: 404 });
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
    keepExistingPdf: true,
  });
  if (!parsed.ok) return NextResponse.json({ error: parsed.error }, { status: 400 });
  if (pdfFile && (!isPdf(pdfFile) || pdfFile.size > ADMIN_LEAFLET_UPLOAD_BYTES)) {
    return NextResponse.json({ error: "PDF musí být soubor .pdf do 40 MB." }, { status: 400 });
  }
  if (coverFile && (!isCover(coverFile) || coverFile.size > 2 * 1024 * 1024)) {
    return NextResponse.json({ error: "Titulka musí být JPG, PNG nebo WebP do 2 MB." }, { status: 400 });
  }

  const uploaded: string[] = [];
  const removePaths: string[] = [];
  let storagePath = typeof existing.storage_path === "string" ? existing.storage_path : null;
  let sourceUrl = typeof existing.source_url === "string" ? existing.source_url : null;
  let coverPath = typeof existing.cover_storage_path === "string" ? existing.cover_storage_path : null;

  if (pdfFile) {
    const nextPath = `admin/${parsed.draft.retailerId}/${id}.pdf`;
    const bytes = Buffer.from(await pdfFile.arrayBuffer());
    const saved = await guard.supabase.storage.from(BUCKET).upload(nextPath, bytes, {
      contentType: "application/pdf",
      upsert: true,
    });
    if (saved.error) return NextResponse.json({ error: "PDF se nepodařilo nahrát do úložiště." }, { status: 502 });
    uploaded.push(nextPath);
    if (storagePath && storagePath !== nextPath && !storagePath.startsWith("http")) removePaths.push(storagePath);
    storagePath = nextPath;
  }
  if (parsed.draft.sourceUrl) sourceUrl = parsed.draft.sourceUrl;

  if (coverFile) {
    const extension = coverFile.type === "image/png" ? "png" : coverFile.type === "image/webp" ? "webp" : "jpg";
    const nextCover = `admin/${parsed.draft.retailerId}/${id}-cover.${extension}`;
    const bytes = Buffer.from(await coverFile.arrayBuffer());
    const saved = await guard.supabase.storage.from(BUCKET).upload(nextCover, bytes, {
      contentType: coverFile.type,
      upsert: true,
    });
    if (saved.error) {
      if (uploaded.length) await guard.supabase.storage.from(BUCKET).remove(uploaded);
      return NextResponse.json({ error: "Titulku se nepodařilo nahrát." }, { status: 502 });
    }
    uploaded.push(nextCover);
    if (coverPath && coverPath !== nextCover && !coverPath.startsWith("http")) removePaths.push(coverPath);
    coverPath = nextCover;
  }

  const { error } = await guard.supabase.from("leaflet_documents").update({
    retailer_id: parsed.draft.retailerId,
    filename: parsed.draft.filename,
    source_url: sourceUrl,
    storage_path: storagePath,
    cover_storage_path: coverPath,
    valid_from: parsed.draft.validFrom,
    valid_to: parsed.draft.validTo,
    processing_status: "downloaded",
  }).eq("id", id);
  if (error) {
    if (uploaded.length) await guard.supabase.storage.from(BUCKET).remove(uploaded);
    return NextResponse.json({ error: "Leták se nepodařilo upravit." }, { status: 502 });
  }
  if (removePaths.length && existing.storage_bucket) {
    await guard.supabase.storage.from(existing.storage_bucket).remove(removePaths);
  }

  return NextResponse.json({
    ok: true,
    id,
    title: parsed.draft.title,
    validFrom: parsed.draft.validFrom,
    validTo: parsed.draft.validTo,
  });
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
