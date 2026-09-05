import { NextRequest } from "next/server";
import { createLeafletSignedUrl, loadLeafletStorageTarget } from "@/lib/leafletStorageServer";

export const dynamic = "force-dynamic";
export const revalidate = 0;

function copyHeader(from: Headers, to: Headers, name: string) {
  const value = from.get(name);
  if (value) to.set(name, value);
}

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  try {
    const target = await loadLeafletStorageTarget(id);
    if (!target) return new Response("Leaflet not found", { status: 404 });

    const signedUrl = await createLeafletSignedUrl(target, target.path, 60);
    const range = request.headers.get("range");
    const upstream = await fetch(signedUrl, {
      headers: range ? { range } : undefined,
      cache: "no-store",
    });
    if (!upstream.ok && upstream.status !== 206) {
      return new Response("Leaflet file unavailable", { status: upstream.status === 404 ? 404 : 502 });
    }

    const headers = new Headers();
    headers.set("content-type", upstream.headers.get("content-type") || target.mimeType);
    headers.set("cache-control", "private, no-store, max-age=0");
    headers.set("referrer-policy", "no-referrer");
    headers.set("x-content-type-options", "nosniff");
    headers.set("content-disposition", `inline; filename*=UTF-8''${encodeURIComponent(target.filename || `letak-${id}.pdf`)}`);
    for (const name of ["content-length", "content-range", "accept-ranges", "etag", "last-modified"]) {
      copyHeader(upstream.headers, headers, name);
    }

    return new Response(upstream.body, { status: upstream.status, headers });
  } catch (error) {
    console.error("[letaky:file] failed", error);
    return new Response("Leaflet file unavailable", { status: 503 });
  }
}
