import { NextResponse } from "next/server";

type MapyEntity = {
  name?: string;
  label?: string;
  location?: string;
  zip?: string;
  position?: { lat?: number; lon?: number };
  regionalStructure?: Array<{ name?: string; type?: string }>;
};

function mapyApiKey(): string {
  return (process.env.MAPY_API_KEY ?? "").trim();
}

function siteReferer(request: Request): string {
  const incoming = request.headers.get("referer");
  if (incoming) return incoming;
  return `${new URL(request.url).origin}/`;
}

export async function GET(request: Request) {
  const query = new URL(request.url).searchParams.get("q")?.trim() ?? "";
  if (query.length < 2) return NextResponse.json({ items: [] });

  const apiKey = mapyApiKey();
  if (!apiKey) {
    return NextResponse.json({ error: "mapy_api_not_configured", items: [] }, { status: 503 });
  }

  const url = new URL("https://api.mapy.com/v1/suggest");
  url.searchParams.set("query", query);
  url.searchParams.set("lang", "cs");
  url.searchParams.set("limit", "7");
  url.searchParams.set("type", "regional");
  url.searchParams.set("locality", "cz");
  url.searchParams.set("apikey", apiKey);

  const response = await fetch(url, {
    cache: "no-store",
    headers: { Referer: siteReferer(request) },
  });
  if (!response.ok) {
    return NextResponse.json({ error: "mapy_api_failed", items: [] }, { status: 502 });
  }

  const payload = (await response.json()) as { items?: MapyEntity[] };
  const items = (payload.items ?? []).flatMap((item) => {
    const lat = Number(item.position?.lat);
    const lon = Number(item.position?.lon);
    if (!Number.isFinite(lat) || !Number.isFinite(lon)) return [];
    const municipality = item.regionalStructure?.find((entry) => entry.type === "regional.municipality")?.name ?? "";
    return [{
      name: item.name ?? municipality,
      label: item.label ?? "",
      location: item.location ?? "",
      city: municipality,
      postcode: item.zip ?? "",
      latitude: lat,
      longitude: lon,
    }];
  });

  return NextResponse.json({ items }, { headers: { "Cache-Control": "private, max-age=60" } });
}
