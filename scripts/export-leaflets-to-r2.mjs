/**
 * Admin-only one-shot export of currently valid PDFs and covers from restricted
 * Supabase Storage to a public R2 CDN. Never call from a web request.
 *
 * Needs an already created R2 bucket and a public custom domain/r2.dev origin.
 * Do not expose SUPABASE_SERVICE_ROLE_KEY or R2 write credentials to visitors.
 */
import { createClient } from "@supabase/supabase-js";
import { spawnSync } from "node:child_process";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const supabaseUrl = process.env.SUPABASE_URL ?? process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
const bucket = process.env.LEAFLETS_R2_BUCKET;
const base = process.env.LEAFLETS_R2_PUBLIC_BASE_URL;
const retailer = process.env.LEAFLETS_EXPORT_RETAILER ?? "billa";

function validOrigin(value) {
  try {
    const url = new URL(value);
    if (url.protocol !== "https:" || url.username || url.password || url.search || url.hash) return null;
    return url.href.replace(/\/+$/, "") + "/";
  } catch { return null; }
}
const origin = validOrigin(base);
if (!supabaseUrl || !serviceKey || !/^[a-z0-9][a-z0-9-]{1,61}$/i.test(bucket ?? "") || !origin) {
  throw new Error("Set SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, LEAFLETS_R2_BUCKET and HTTPS LEAFLETS_R2_PUBLIC_BASE_URL.");
}
if (retailer !== "all" && !/^[a-z0-9-]+$/.test(retailer)) throw new Error("Invalid LEAFLETS_EXPORT_RETAILER.");

function pragueToday() {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Prague", year: "numeric", month: "2-digit", day: "2-digit",
  }).format(new Date());
}
function catalogueTitle(sourceUrl, fallback) {
  try {
    const disposition = new URL(sourceUrl).searchParams.get("response-content-disposition") ?? "";
    const match = disposition.match(/filename\*?=(?:UTF-8''|["'])?([^;"']+)/i);
    if (!match) return fallback;
    let name = match[1];
    for (let index = 0; index < 2; index++) {
      try { name = decodeURIComponent(name); } catch { break; }
    }
    name = name.replace(/\.pdf$/i, "").trim();
    return name && name.length <= 180 ? name : fallback;
  } catch { return fallback; }
}
function wranglerUpload(file, key, contentType, disposition) {
  const command = process.platform === "win32" ? "npx.cmd" : "npx";
  const args = ["wrangler", "r2", "object", "put", `${bucket}/${key}`,
    "--remote", "--file", file, "--content-type", contentType,
    "--content-disposition", disposition,
    "--cache-control", "public, max-age=86400, s-maxage=604800"];
  const result = spawnSync(command, args, { cwd: root, stdio: "inherit", shell: false });
  if (result.error || result.status !== 0) throw result.error ?? new Error(`R2 upload failed for ${key}`);
}
const today = pragueToday();
const supabase = createClient(supabaseUrl, serviceKey, { auth: { autoRefreshToken: false, persistSession: false } });
let query = supabase.from("leaflet_documents")
  .select("id,retailer_id,filename,source_url,valid_from,valid_to,page_count,created_at,storage_bucket,storage_path,cover_storage_path,processing_status")
  .lte("valid_from", today).gte("valid_to", today)
  .not("storage_path", "is", null).not("cover_storage_path", "is", null)
  .not("processing_status", "in", "(failed,error,rejected,cancelled)")
  .order("created_at", { ascending: false }).limit(50);
if (retailer !== "all") query = query.eq("retailer_id", retailer);
const { data: documents, error } = await query;
if (error) throw new Error(`Leaflet lookup failed: ${error.message}`);
if (!documents?.length) throw new Error("No current stored leaflets; refusing to publish an empty manifest.");
const temp = await mkdtemp(path.join(tmpdir(), "setrik-r2-leaflets-"));
const leaflets = [];
try {
  for (const row of documents) {
    if (!row.storage_bucket || !row.storage_path || !row.cover_storage_path ||
        !/^[0-9a-f-]{36}$/i.test(row.id)) {
      throw new Error("Incomplete leaflet document; export aborted.");
    }
    const store = row.retailer_id.toLowerCase();
    if (!/^[a-z0-9-]+$/.test(store)) throw new Error("Invalid retailer identifier.");
    const { data: pdf, error: pdfError } = await supabase.storage.from(row.storage_bucket).download(row.storage_path);
    if (pdfError || !pdf) throw new Error(`PDF download failed for ${row.id}: ${pdfError?.message ?? "missing file"}`);
    const { data: cover, error: coverError } = await supabase.storage.from(row.storage_bucket).download(row.cover_storage_path);
    if (coverError || !cover) throw new Error(`Cover download failed for ${row.id}: ${coverError?.message ?? "missing file"}`);
    const kind = (cover.type || "").toLowerCase();
    const filename = row.cover_storage_path.toLowerCase();
    const ext = kind.includes("webp") || filename.endsWith(".webp") ? "webp"
      : kind.includes("jpeg") || /\\.jpe?g$/.test(filename) ? "jpg"
      : kind.includes("png") || filename.endsWith(".png") ? "png"
      : null;
    if (!ext) throw new Error(`Unsupported cover image for ${row.id} (${kind})`);
    const coverType = ext === "jpg" ? "image/jpeg" : `image/${ext}`;
    const prefix = `letaky/${store}/${row.id}/`;
    const pdfKey = prefix + "original.pdf";
    const coverKey = prefix + "cover." + ext;
    const pdfFile = path.join(temp, row.id + ".pdf");
    const coverFile = path.join(temp, row.id + "." + ext);
    await writeFile(pdfFile, Buffer.from(await pdf.arrayBuffer()));
    await writeFile(coverFile, Buffer.from(await cover.arrayBuffer()));
    wranglerUpload(pdfFile, pdfKey, "application/pdf", "inline");
    wranglerUpload(coverFile, coverKey, coverType, "inline");
    const fallbackName = `${store.toUpperCase()} akční leták`;
    leaflets.push({
      id: row.id, retailer_id: store,
      filename: catalogueTitle(row.source_url, fallbackName),
      source_url: null,
      valid_from: row.valid_from, valid_to: row.valid_to,
      page_count: row.page_count, created_at: row.created_at,
      has_stored_document: true,
      pdf_url: new URL(pdfKey, origin).href,
      cover_url: new URL(coverKey, origin).href,
    });
    console.info(`Uploaded ${store} leaflet ${row.id}`);
  }
  const target = path.join(root, "src/data/leafletsR2Manifest.json");
  await writeFile(target, JSON.stringify({ generatedAt: new Date().toISOString(), leaflets }, null, 2) + "\n");
  console.info(`Wrote ${leaflets.length} live leaflet records to src/data/leafletsR2Manifest.json`);
} finally {
  await rm(temp, { recursive: true, force: true });
}
