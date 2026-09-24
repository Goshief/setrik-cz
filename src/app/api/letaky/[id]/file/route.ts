import { NextResponse } from "next/server";
import { isLeafletDocumentId } from "@/lib/activeLeaflet";
import { getSupabaseAdmin } from "@/lib/supabaseAdmin";

type Props = { params: Promise<{ id: string }> };

export const dynamic = "force-dynamic";

export async function GET(_request: Request, { params }: Props) {
  const { id } = await params;
  if (!isLeafletDocumentId(id)) return NextResponse.json({ error: "invalid_leaflet_id" }, { status: 400 });

  try {
    const admin = getSupabaseAdmin();
    const { data: row, error } = await admin
      .from("leaflet_documents")
      .select("storage_bucket,storage_path,filename,valid_from,valid_to")
      .eq("id", id)
      .maybeSingle();

    if (error || !row?.storage_bucket || !row?.storage_path) {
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

    const { data: blob, error: downloadError } = await admin.storage
      .from(row.storage_bucket)
      .download(row.storage_path);
    if (downloadError || !blob) {
      return NextResponse.json({ error: "leaflet_file_unavailable" }, { status: 503 });
    }

    return new NextResponse(blob.stream(), {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": "inline",
        "Cache-Control": "private, max-age=300",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch {
    return NextResponse.json({ error: "leaflet_file_unavailable" }, { status: 503 });
  }
}
