import { NextResponse } from "next/server";
import { isLeafletDocumentId } from "@/lib/activeLeaflet";
import { getSupabaseAdmin } from "@/lib/supabaseAdmin";

type Props = { params: Promise<{ id: string }> };

export const dynamic = "force-dynamic";

function shortPdfHash(value: unknown): string | null {
  const match = String(value ?? "").match(/__([a-f0-9]{16})\.pdf$/i);
  return match?.[1]?.toLowerCase() ?? null;
}

export async function GET(_request: Request, { params }: Props) {
  const { id } = await params;
  if (!isLeafletDocumentId(id)) {
    return NextResponse.json({ error: "invalid_leaflet_id" }, { status: 400 });
  }

  try {
    const admin = getSupabaseAdmin();
    const { data: row, error } = await admin
      .from("leaflet_documents")
      .select("retailer_id,storage_bucket,storage_path,filename,cover_storage_path,valid_from,valid_to")
      .eq("id", id)
      .maybeSingle();

    if (error || !row?.storage_bucket) {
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

    let coverPath = typeof row.cover_storage_path === "string" && row.cover_storage_path.trim()
      ? row.cover_storage_path.trim()
      : null;

    if (!coverPath && row.retailer_id) {
      const hash = shortPdfHash(row.storage_path) ?? shortPdfHash(row.filename);
      if (hash) {
        const { data: intakes } = await admin
          .from("leaflet_pdf_intake")
          .select("batch_id,pdf_sha256")
          .eq("store_id", row.retailer_id)
          .order("created_at", { ascending: false })
          .limit(50);
        const intake = (intakes ?? []).find((item: { batch_id?: string | null; pdf_sha256?: string | null }) =>
          Boolean(item?.batch_id) && String(item.pdf_sha256 ?? "").toLowerCase().startsWith(hash),
        );

        if (intake?.batch_id) {
          const { data: page } = await admin
            .from("leaflet_pdf_pages")
            .select("image_storage_path")
            .eq("batch_id", intake.batch_id)
            .eq("page_no", 1)
            .maybeSingle();
          if (page?.image_storage_path) {
            coverPath = page.image_storage_path;
            await admin.from("leaflet_documents").update({ cover_storage_path: coverPath }).eq("id", id);
          }
        }
      }
    }

    if (!coverPath) {
      return NextResponse.json({ error: "leaflet_cover_not_found" }, { status: 404 });
    }

    // Keep leaflet covers same-origin. Redirecting the browser to a signed
    // Supabase URL can be blocked by the site's image/CSP policy and produces
    // a broken image even when the object exists. Proxy the stored bytes here.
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
        "Cache-Control": "public, max-age=300, s-maxage=3600, stale-while-revalidate=86400",
        "Content-Disposition": "inline",
      },
    });
  } catch {
    return NextResponse.json({ error: "leaflet_cover_unavailable" }, { status: 503 });
  }
}
