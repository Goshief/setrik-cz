function parseTile(value: string | undefined): number | null {
  if (!value || !/^\d+$/.test(value)) return null;
  const parsed = Number(value);
  return Number.isSafeInteger(parsed) ? parsed : null;
}

function siteReferer(request: Request): string {
  const incoming = request.headers.get("referer");
  if (incoming) return incoming;
  return `${new URL(request.url).origin}/`;
}

export async function GET(
  request: Request,
  context: { params: Promise<{ z: string; x: string; y: string }> },
) {
  const { z, x, y } = await context.params;
  const zoom = parseTile(z);
  const tileX = parseTile(x);
  const tileY = parseTile(y);
  if (zoom == null || tileX == null || tileY == null || zoom > 19) {
    return new Response("Invalid tile", { status: 400 });
  }

  const apiKey = (process.env.MAPY_API_KEY ?? "").trim();
  if (!apiKey) return new Response("Mapy.com API is not configured", { status: 503 });

  const url = new URL(`https://api.mapy.com/v1/maptiles/basic/256/${zoom}/${tileX}/${tileY}`);
  url.searchParams.set("apikey", apiKey);
  const upstream = await fetch(url, {
    headers: { Referer: siteReferer(request) },
    cf: { cacheTtl: 86400, cacheEverything: true },
  } as RequestInit);
  if (!upstream.ok) return new Response("Tile unavailable", { status: upstream.status });

  return new Response(upstream.body, {
    status: 200,
    headers: {
      "Content-Type": upstream.headers.get("content-type") ?? "image/png",
      "Cache-Control": "public, max-age=86400, s-maxage=86400",
    },
  });
}
