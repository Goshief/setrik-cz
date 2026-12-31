import { publicLeafletAccess } from "@/lib/publicLeafletAccess";
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { preparedLeafletCover } from "@/lib/leafletCoverAssets";
import { NextResponse } from "next/server";
import { isLeafletDocumentId } from "@/lib/activeLeaflet";
import { loadLeafletDocumentForDelivery } from "@/lib/leafletDocumentRead";
import { allowedCoverSource, MAX_LEAFLET_COVER_BYTES } from "@/lib/leafletSourcePolicy";
import { getSupabaseAdmin } from "@/lib/supabaseAdmin";

type Props = { params: Promise<{ id: string }> };

export const dynamic = "force-dynamic";

async function fetchOfficialCover(source: URL): Promise<NextResponse> {
  try {
    const upstream = await fetch(source, {
      headers: { Accept: "image/jpeg,image/png,image/webp" },
      redirect: "manual",
      signal: AbortSignal.timeout(8000),
    });
    if (upstream.status !== 200 || !upstream.body) {
      await upstream.body?.cancel();
      return NextResponse.json({ error: "leaflet_cover_not_found" }, { status: 404 });
    }
    const type = upstream.headers.get("content-type") ?? "";
    if (!/^image\/(jpeg|png|webp)/i.test(type)) {
      await upstream.body.cancel();
      return NextResponse.json({ error: "leaflet_cover_not_found" }, { status: 404 });
    }
    const length = Number(upstream.headers.get("content-length"));
    if (Number.isFinite(length) && length > MAX_LEAFLET_COVER_BYTES) {
      await upstream.body.cancel();
      return NextResponse.json({ error: "leaflet_cover_unavailable" }, { status: 503 });
    }
    const bytes = await upstream.arrayBuffer();
    if (bytes.byteLength > MAX_LEAFLET_COVER_BYTES) {
      return NextResponse.json({ error: "leaflet_cover_unavailable" }, { status: 503 });
    }
    return new NextResponse(bytes, {
      status: 200,
      headers: {
        "Content-Type": type.split(";")[0] || "image/jpeg",
        "Cache-Control": "public, max-age=3600, s-maxage=86400, stale-while-revalidate=604800",
        "Content-Disposition": "inline",
      },
    });
  } catch {
    return NextResponse.json({ error: "leaflet_cover_unavailable" }, { status: 503 });
  }
}

export async function GET(request: Request, { params }: Props) {
  const { id } = await params;
  if (!isLeafletDocumentId(id)) {
    return NextResponse.json({ error: "invalid_leaflet_id" }, { status: 400 });
  }

  try {
    const prepared = preparedLeafletCover(id);
    if (prepared) {
      try {
        const { env } = getCloudflareContext();
        const assets = (env as { ASSETS?: { fetch(input: URL): Promise<Response> } }).ASSETS;
        const result = await assets?.fetch(new URL(prepared, request.url));
        if (result?.ok && result.headers.get("content-type")?.startsWith("image/")) {
          const headers = new Headers(result.headers);
          headers.set("Cache-Control", "private, max-age=3600");
          headers.set("X-Content-Type-Options", "nosniff");
          return new NextResponse(result.body, { headers });
        }
        await result?.body?.cancel();
      } catch {
        // Non-Cloudflare development and a missing asset can use the existing source.
      }
    }
    const access = await publicLeafletAccess(id);
    if (access) return access;
    const admin = getSupabaseAdmin();
    const row = await loadLeafletDocumentForDelivery(admin, id);

    if (!row?.storage_bucket) {
      return NextResponse.json({ error: "leaflet_cover_not_found" }, { status: 404 });
    }

    const today = new Intl.DateTimeFormat("en-CA", {
      timeZone: "Europe/Prague",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(new Date());

    if (!row.valid_from || !row.valid_to || row.valid_from > row.valid_to || today > row.valid_to) {
      return NextResponse.json({ error: "leaflet_not_current" }, { status: 404 });
    }

    const coverPath = typeof row.cover_storage_path === "string" && row.cover_storage_path.trim()
      ? row.cover_storage_path.trim()
      : null;

    // Never repair missing cover metadata on a user-facing GET. The old fallback
    // scanned leaflet_pdf_intake, queried leaflet_pdf_pages and wrote back to the
    // database, multiplying I/O for every missing cover. Cover generation belongs
    // in ingestion/admin jobs, not in public traffic.
    if (!coverPath) {
      return NextResponse.json({ error: "leaflet_cover_not_found" }, { status: 404 });
    }

    if (coverPath.startsWith("http://") || coverPath.startsWith("https://")) {
      const remote = allowedCoverSource(coverPath);
      if (!remote) return NextResponse.json({ error: "leaflet_cover_not_found" }, { status: 404 });
      // Globus uses an official CDN with extensionless image identifiers.
      // Let the browser negotiate the image directly instead of rejecting CDN redirects.
      if (remote.hostname === "action-offers.globus.cz") {
        return NextResponse.redirect(remote, { status: 307, headers: { "Cache-Control": "public, max-age=300" } });
      }
      return fetchOfficialCover(remote);
    }

    // The intake bucket is private. A short-lived signed URL lets the browser
    // fetch the image directly from Storage instead of proxying its bytes through
    // a Cloudflare Worker (which can time out on storage downloads).
    // Only catalog-authorized, current leaflet IDs reach this branch.
    try {
      const { data: signed, error: signError } = await admin.storage
        .from(row.storage_bucket)
        .createSignedUrl(coverPath, 300);
      if (!signError && signed?.signedUrl) {
        const signedUrl = new URL(signed.signedUrl);
        const supabaseUrl = new URL(process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL || "");
        if (signedUrl.protocol === "https:" && signedUrl.origin === supabaseUrl.origin) {
          return NextResponse.redirect(signedUrl, {
            status: 307,
            headers: { "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" },
          });
        }
      }
    } catch {
      // Retain the original download path when signing is unavailable.
    }

    const { data: blob, error: downloadError } = await admin.storage
      .from(row.storage_bucket)
      .download(coverPath);

    if (downloadError || !blob) {
      return NextResponse.json({ error: "leaflet_cover_unavailable" }, { status: 503 });
    }

    return new NextResponse(await blob.arrayBuffer(), {
      status: 200,
      headers: {
        "Content-Type": blob.type || "image/png",
        "Cache-Control": "public, max-age=3600, s-maxage=86400, stale-while-revalidate=604800",
        "Content-Disposition": "inline",
      },
    });
  } catch {
    return NextResponse.json({ error: "leaflet_cover_unavailable" }, { status: 503 });
  }
}
