import { NextResponse } from "next/server";
import { coverPathForPdf, createLeafletSignedUrl, loadCurrentLeafletStorageLocation } from "@/lib/leafletStorageServer";

type Context = { params: Promise<{ id: string }> };

export async function GET(_request: Request, { params }: Context) {
  const { id } = await params;
  try {
    const location = await loadCurrentLeafletStorageLocation(id);
    if (!location) return NextResponse.json({ error: "leaflet_not_found" }, { status: 404, headers: { "Cache-Control": "no-store" } });
    const signedUrl = await createLeafletSignedUrl({ ...location, path: coverPathForPdf(location.path) }, 300);
    if (!signedUrl) return NextResponse.json({ error: "leaflet_cover_unavailable" }, { status: 404, headers: { "Cache-Control": "public, max-age=60" } });
    return NextResponse.redirect(signedUrl, 307);
  } catch {
    return NextResponse.json({ error: "leaflet_cover_unavailable" }, { status: 503, headers: { "Cache-Control": "no-store" } });
  }
}
