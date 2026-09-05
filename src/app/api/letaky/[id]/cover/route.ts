import { createLeafletSignedUrl, leafletCoverStoragePath, loadLeafletStorageTarget } from "@/lib/leafletStorageServer";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  try {
    const target = await loadLeafletStorageTarget(id);
    if (!target) return new Response("Leaflet not found", { status: 404 });

    const coverPath = leafletCoverStoragePath(target.path);
    const signedUrl = await createLeafletSignedUrl(target, coverPath, 300);
    const upstream = await fetch(signedUrl, { cache: "no-store" });
    if (!upstream.ok) {
      return new Response("Cover not found", { status: upstream.status === 404 ? 404 : 502 });
    }

    const headers = new Headers();
    headers.set("content-type", upstream.headers.get("content-type") || "image/webp");
    headers.set("cache-control", "public, max-age=300, s-maxage=900, stale-while-revalidate=86400");
    headers.set("x-content-type-options", "nosniff");
    const length = upstream.headers.get("content-length");
    if (length) headers.set("content-length", length);
    return new Response(upstream.body, { status: 200, headers });
  } catch (error) {
    console.error("[letaky:cover] failed", error);
    return new Response("Cover unavailable", { status: 503 });
  }
}
