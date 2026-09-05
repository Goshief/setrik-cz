import { NextResponse } from "next/server";
import { createLeafletSignedUrl, loadCurrentLeafletStorageLocation } from "@/lib/leafletStorageServer";

type Context = { params: Promise<{ id: string }> };

export async function GET(_request: Request, { params }: Context) {
  const { id } = await params;
  try {
    const location = await loadCurrentLeafletStorageLocation(id);
    if (!location) return NextResponse.json({ error: "leaflet_not_found" }, { status: 404, headers: { "Cache-Control": "no-store" } });
    const signedUrl = await createLeafletSignedUrl(location, 120);
    if (!signedUrl) return NextResponse.json({ error: "leaflet_file_unavailable" }, { status: 503, headers: { "Cache-Control": "no-store" } });
    return NextResponse.redirect(signedUrl, 307);
  } catch {
    return NextResponse.json({ error: "leaflet_file_unavailable" }, { status: 503, headers: { "Cache-Control": "no-store" } });
  }
}
