import { publicLeafletAccess } from "@/lib/publicLeafletAccess";
import { officialPdfResponse } from "@/lib/leafletPdfDelivery";
import { NextResponse } from "next/server";
import { isLeafletDocumentId } from "@/lib/activeLeaflet";
import { loadLeafletDocumentForDelivery } from "@/lib/leafletDocumentRead";
import { allowedPdfSource } from "@/lib/leafletSourcePolicy";
import { getSupabaseAdmin } from "@/lib/supabaseAdmin";


type Props = { params: Promise<{ id: string }> };

export const dynamic = "force-dynamic";

export async function GET(request: Request, { params }: Props) {
  const { id } = await params;
  if (!isLeafletDocumentId(id)) return NextResponse.json({ error: "invalid_leaflet_id" }, { status: 400 });

  const access = await publicLeafletAccess(id);
  if (access) return access;
  try {
    const admin = getSupabaseAdmin();
    const row = await loadLeafletDocumentForDelivery(admin, id);

    if (!row) {
      return NextResponse.json({ error: "leaflet_not_found" }, { status: 404 });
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

    // Redirect directly to an allowlisted official PDF; never proxy large bodies through the Worker.
    const source = allowedPdfSource(row.source_url);
    const reader = new URL(request.url).searchParams.get("reader") === "1";
    if (source) {
      if (reader) {
        const pdf = await officialPdfResponse(source, request);
        if (pdf) return pdf;
        return NextResponse.json({ error: "leaflet_file_unavailable" }, { status: 503 });
      }
      return NextResponse.redirect(source.href, { status: 302, headers: { "Cache-Control": "no-store" } });
    }

    if (row.storage_bucket && row.storage_path && !row.storage_path.includes("/remote-catalog-")) {
      const { data: signed, error: signedError } = await admin.storage
        .from(row.storage_bucket)
        .createSignedUrl(row.storage_path, 300);
      if (!signedError && signed?.signedUrl) {
        if (reader) {
          const pdf = await officialPdfResponse(new URL(signed.signedUrl), request);
          if (pdf) return pdf;
          return NextResponse.json({ error: "leaflet_file_unavailable" }, { status: 503 });
        }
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
