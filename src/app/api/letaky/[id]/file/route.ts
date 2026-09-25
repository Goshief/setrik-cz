import { NextResponse } from "next/server";
import { isLeafletDocumentId } from "@/lib/activeLeaflet";
import { getSupabaseAdmin } from "@/lib/supabaseAdmin";

type Props = { params: Promise<{ id: string }> };

export const dynamic = "force-dynamic";

// Only fetch official PDF hosts we explicitly support. Never proxy arbitrary URLs
// stored in the database (which would turn this public route into an SSRF proxy).
const PDF_SOURCE_HOSTS = new Set([
  "view.publitas.com",
  "liveecpaperdmp.blob.core.windows.net",
]);
const MAX_PDF_BYTES = 50 * 1024 * 1024;

function allowedPdfSource(value: unknown): URL | null {
  if (typeof value !== "string") return null;
  try {
    const url = new URL(value);
    return url.protocol === "https:" &&
      PDF_SOURCE_HOSTS.has(url.hostname.toLowerCase()) &&
      url.pathname.toLowerCase().endsWith(".pdf")
      ? url
      : null;
  } catch {
    return null;
  }
}

async function officialPdfResponse(source: URL, request: Request): Promise<Response | null> {
  const range = request.headers.get("range");
  const headers = new Headers({ Accept: "application/pdf" });
  if (range && /^bytes=\d*-\d*$/.test(range)) headers.set("Range", range);

  try {
    const upstream = await fetch(source, {
      headers,
      signal: AbortSignal.timeout(15000),
    });
    if (!upstream.ok || !upstream.body) {
      await upstream.body?.cancel();
      return null;
    }
    const length = Number(upstream.headers.get("content-length"));
    if (Number.isFinite(length) && length > MAX_PDF_BYTES) {
      await upstream.body.cancel();
      return null;
    }
    const type = upstream.headers.get("content-type") ?? "";
    if (type && !/application\/pdf|application\/octet-stream/i.test(type)) {
      await upstream.body.cancel();
      return null;
    }

    const outgoing = new Headers({
      "Content-Type": "application/pdf",
      "Content-Disposition": "inline; filename=\"letak.pdf\"",
      "Cache-Control": "public, max-age=0, s-maxage=3600, stale-while-revalidate=86400",
      "X-Content-Type-Options": "nosniff",
    });
    for (const name of ["content-range", "content-length", "accept-ranges"]) {
      const value = upstream.headers.get(name);
      if (value) outgoing.set(name, value);
    }
    return new Response(upstream.body, {
      status: upstream.status,
      headers: outgoing,
    });
  } catch {
    return null;
  }
}

export async function GET(request: Request, { params }: Props) {
  const { id } = await params;
  if (!isLeafletDocumentId(id)) return NextResponse.json({ error: "invalid_leaflet_id" }, { status: 400 });

  try {
    const admin = getSupabaseAdmin();
    const { data: row, error } = await admin
      .from("leaflet_documents")
      .select("storage_bucket,storage_path,source_url,valid_from,valid_to")
      .eq("id", id)
      .maybeSingle();

    if (error || !row) {
      return NextResponse.json({ error: "leaflet_not_found" }, { status: 404 });
    }

    const today = new Intl.DateTimeFormat("en-CA", {
      timeZone: "Europe/Prague",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(new Date());
    if (!row.valid_from || !row.valid_to || today < row.valid_from || today > row.valid_to) {
      return NextResponse.json({ error: "leaflet_not_current" }, { status: 404 });
    }

    // Existing Supabase Storage metadata can point at removed files after a quota
    // incident. Serve the original official PDF inline instead of redirecting the
    // browser to a broken signed Storage URL. This works for card page-one previews
    // and the full, scrollable PDF viewer on /letaky/[id].
    const source = allowedPdfSource(row.source_url);
    if (source) {
      const pdf = await officialPdfResponse(source, request);
      if (pdf) return pdf;
    }

    // Retain the original stored-PDF path for documents without a supported origin.
    if (row.storage_bucket && row.storage_path) {
      const { data: signed, error: signedError } = await admin.storage
        .from(row.storage_bucket)
        .createSignedUrl(row.storage_path, 300);
      if (!signedError && signed?.signedUrl) {
        return NextResponse.redirect(signed.signedUrl, {
          status: 302,
          headers: { "Cache-Control": "no-store" },
        });
      }
    }

    return NextResponse.json({ error: "leaflet_file_unavailable" }, { status: 503 });
  } catch {
    return NextResponse.json({ error: "leaflet_file_unavailable" }, { status: 503 });
  }
}
