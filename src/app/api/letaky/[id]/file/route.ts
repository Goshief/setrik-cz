import { NextResponse } from "next/server";
import { isLeafletDocumentId } from "@/lib/activeLeaflet";
import { loadLeafletDocumentForDelivery } from "@/lib/leafletDocumentRead";
import { allowedPdfSource } from "@/lib/leafletSourcePolicy";
import { getSupabaseAdmin } from "@/lib/supabaseAdmin";

import { directGlobusPdfResponse, officialPdfResponse } from "@/lib/leafletPdfDelivery";

type Props = { params: Promise<{ id: string }> };

export const dynamic = "force-dynamic";

export async function GET(request: Request, { params }: Props) {
  const { id } = await params;
  if (!isLeafletDocumentId(id)) return NextResponse.json({ error: "invalid_leaflet_id" }, { status: 400 });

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
    if (!row.valid_from || !row.valid_to || today < row.valid_from || today > row.valid_to) {
      return NextResponse.json({ error: "leaflet_not_current" }, { status: 404 });
    }

    // Existing Supabase Storage metadata can point at removed files after a quota
    // incident. Serve the original official PDF inline instead of redirecting the
    // browser to a broken signed Storage URL. This works for card page-one previews
    // and the full, scrollable PDF viewer on /letaky/[id].
    const source = allowedPdfSource(row.source_url);
    if (source) {
      const direct = directGlobusPdfResponse(source);
      if (direct) return direct;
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
