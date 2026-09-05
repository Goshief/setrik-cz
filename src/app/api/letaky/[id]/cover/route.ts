import { NextResponse } from "next/server";
import { isLeafletDocumentId } from "@/lib/activeLeaflet";
import { getSupabaseAdmin } from "@/lib/supabaseAdmin";

type Props = { params: Promise<{ id: string }> };

export const dynamic = "force-dynamic";

export async function GET(_request: Request, { params }: Props) {
  const { id } = await params;
  if (!isLeafletDocumentId(id)) {
    return NextResponse.json({ error: "invalid_leaflet_id" }, { status: 400 });
  }

  try {
    const admin = getSupabaseAdmin();
    const { data: row, error } = await admin
      .from("leaflet_documents")
      .select("storage_bucket,cover_storage_path,valid_from,valid_to")
      .eq("id", id)
      .maybeSingle();

    if (error || !row?.storage_bucket || !row?.cover_storage_path) {
      return NextResponse.json({ error: "leaflet_cover_not_found" }, { status: 404 });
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

    const { data: signed, error: signedError } = await admin.storage
      .from(row.storage_bucket)
      .createSignedUrl(row.cover_storage_path, 3600);

    if (signedError || !signed?.signedUrl) {
      return NextResponse.json({ error: "leaflet_cover_unavailable" }, { status: 503 });
    }

    return NextResponse.redirect(signed.signedUrl, {
      status: 302,
      headers: {
        "Cache-Control": "public, max-age=300, s-maxage=3600, stale-while-revalidate=86400",
      },
    });
  } catch {
    return NextResponse.json({ error: "leaflet_cover_unavailable" }, { status: 503 });
  }
}
