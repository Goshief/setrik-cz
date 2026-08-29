import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

type RouteContext = {
  params: Promise<{ z: string; x: string; y: string }>;
};

function validTileCoordinate(value: string): number | null {
  return /^\d+$/.test(value) ? Number(value) : null;
}

export async function GET(_request: Request, context: RouteContext) {
  const { z: rawZ, x: rawX, y: rawY } = await context.params;
  const z = validTileCoordinate(rawZ);
  const x = validTileCoordinate(rawX);
  const y = validTileCoordinate(rawY);
  if (
    z == null ||
    x == null ||
    y == null ||
    z > 20 ||
    x >= 2 ** z ||
    y >= 2 ** z
  ) {
    return NextResponse.json({ error: "Neplatná mapová dlaždice." }, { status: 400 });
  }

  const apiKey = process.env.MAPY_API_KEY?.trim();
  if (!apiKey) {
    return NextResponse.json(
      { error: "Mapa není nakonfigurována." },
      { status: 503 },
    );
  }

  const endpoint = new URL(
    `https://api.mapy.com/v1/maptiles/basic/256/${z}/${x}/${y}`,
  );
  endpoint.searchParams.set("lang", "cs");
  endpoint.searchParams.set("apikey", apiKey);

  try {
    const response = await fetch(endpoint, {
      headers: { accept: "image/png,image/webp,image/*" },
      next: { revalidate: 86_400 },
    });
    if (!response.ok || !response.body) {
      return new NextResponse(null, { status: 502 });
    }
    return new NextResponse(response.body, {
      headers: {
        "Content-Type": response.headers.get("content-type") ?? "image/png",
        "Cache-Control": "public, max-age=86400, s-maxage=604800",
      },
    });
  } catch {
    return new NextResponse(null, { status: 502 });
  }
}
