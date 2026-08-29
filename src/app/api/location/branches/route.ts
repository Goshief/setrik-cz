import { NextResponse } from "next/server";

type StoreBranch = {
  id: string | number;
  retailer_id: string;
  branch_name: string | null;
  address_line: string | null;
  city: string | null;
  postal_code: string | null;
  latitude: number;
  longitude: number;
  is_active: boolean;
};

function toRad(value: number) {
  return (value * Math.PI) / 180;
}

function distanceKm(lat1: number, lon1: number, lat2: number, lon2: number) {
  const earthKm = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return earthKm * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const latitude = Number(params.get("lat"));
  const longitude = Number(params.get("lon"));
  const radiusKm = Math.min(50, Math.max(0.1, Number(params.get("radius")) || 5));

  if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) {
    return NextResponse.json({ error: "invalid_coordinates", branches: [] }, { status: 400 });
  }

  const supabaseUrl = (process.env.NEXT_PUBLIC_SUPABASE_URL ?? "").trim();
  const supabaseKey = (
    process.env.SUPABASE_SERVICE_ROLE_KEY ??
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_DEFAULT_KEY ??
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ??
    ""
  ).trim();
  if (!supabaseUrl || !supabaseKey) {
    return NextResponse.json({ error: "supabase_not_configured", branches: [] }, { status: 503 });
  }

  const latDelta = radiusKm / 111.32;
  const lonDelta = radiusKm / Math.max(20, 111.32 * Math.cos(toRad(latitude)));
  const rest = new URL(`${supabaseUrl.replace(/\/$/, "")}/rest/v1/store_branches`);
  rest.searchParams.set("select", "id,retailer_id,branch_name,address_line,city,postal_code,latitude,longitude,is_active");
  rest.searchParams.set("is_active", "eq.true");
  rest.searchParams.set("latitude", `gte.${latitude - latDelta}`);
  rest.searchParams.append("latitude", `lte.${latitude + latDelta}`);
  rest.searchParams.set("longitude", `gte.${longitude - lonDelta}`);
  rest.searchParams.append("longitude", `lte.${longitude + lonDelta}`);
  rest.searchParams.set("limit", "5000");

  try {
    const response = await fetch(rest, {
      headers: { apikey: supabaseKey, Authorization: `Bearer ${supabaseKey}` },
      cache: "no-store",
      signal: AbortSignal.timeout(12000),
    });
    if (!response.ok) {
      return NextResponse.json(
        { error: "branches_backend_failed", upstreamStatus: response.status, branches: [] },
        { status: 502 },
      );
    }

    const rows = (await response.json()) as StoreBranch[];
    const branches = rows
      .filter((row) => Number.isFinite(Number(row.latitude)) && Number.isFinite(Number(row.longitude)))
      .map((row) => ({ ...row, distanceKm: distanceKm(latitude, longitude, Number(row.latitude), Number(row.longitude)) }))
      .filter((row) => row.distanceKm <= radiusKm)
      .sort((a, b) => a.distanceKm - b.distanceKm);

    return NextResponse.json({ branches }, { headers: { "Cache-Control": "private, max-age=60" } });
  } catch {
    return NextResponse.json({ error: "branches_backend_timeout", branches: [] }, { status: 504 });
  }
}
