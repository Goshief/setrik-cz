import { NextResponse } from "next/server";
import { recoveryBranchesInBoundingBox } from "@/lib/recoveryCatalogRuntime";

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
  distanceKm?: number;
};

type MapyEntity = {
  name?: string;
  label?: string;
  location?: string;
  zip?: string;
  position?: { lat?: number; lon?: number };
  regionalStructure?: Array<{ name?: string; type?: string }>;
};

type RetailerDefinition = {
  id: string;
  query: string;
  aliases: string[];
};

type BoundingBox = {
  minLat: number;
  maxLat: number;
  minLon: number;
  maxLon: number;
};

type SupabaseBranchLoad = {
  ok: boolean;
  rows: StoreBranch[];
};

const RETAILERS: RetailerDefinition[] = [
  { id: "lidl", query: "Lidl", aliases: ["lidl"] },
  { id: "kaufland", query: "Kaufland", aliases: ["kaufland"] },
  { id: "albert", query: "Albert", aliases: ["albert"] },
  { id: "tesco", query: "Tesco", aliases: ["tesco"] },
  { id: "penny", query: "PENNY", aliases: ["penny", "penny market"] },
  { id: "billa", query: "BILLA", aliases: ["billa"] },
  { id: "globus", query: "Globus", aliases: ["globus"] },
  { id: "dm", query: "dm drogerie", aliases: ["dm drogerie", "dm drogerie markt"] },
  { id: "rossmann", query: "ROSSMANN", aliases: ["rossmann"] },
  { id: "teta", query: "Teta drogerie", aliases: ["teta", "teta drogerie"] },
];

const MAPY_PAGE_LIMIT = 15;
const MAPY_MAX_SPLIT_DEPTH = 4;
const SUPABASE_TIMEOUT_MS = 8000;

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

function normalize(value: string | null | undefined) {
  return (value ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLocaleLowerCase("cs-CZ")
    .replace(/\s+/g, " ")
    .trim();
}

function matchesRetailer(entity: MapyEntity, retailer: RetailerDefinition) {
  const haystack = normalize(`${entity.name ?? ""} ${entity.label ?? ""}`);
  return retailer.aliases.some((alias) => haystack.includes(alias));
}

function bbox(latitude: number, longitude: number, radiusKm: number): BoundingBox {
  const latDelta = radiusKm / 111.32;
  const lonDelta = radiusKm / Math.max(20, 111.32 * Math.cos(toRad(latitude)));
  return {
    minLat: latitude - latDelta,
    maxLat: latitude + latDelta,
    minLon: longitude - lonDelta,
    maxLon: longitude + lonDelta,
  };
}

function splitBoundingBox(area: BoundingBox): BoundingBox[] {
  const midLat = (area.minLat + area.maxLat) / 2;
  const midLon = (area.minLon + area.maxLon) / 2;
  return [
    { minLat: area.minLat, maxLat: midLat, minLon: area.minLon, maxLon: midLon },
    { minLat: area.minLat, maxLat: midLat, minLon: midLon, maxLon: area.maxLon },
    { minLat: midLat, maxLat: area.maxLat, minLon: area.minLon, maxLon: midLon },
    { minLat: midLat, maxLat: area.maxLat, minLon: midLon, maxLon: area.maxLon },
  ];
}

function addDistance(branch: StoreBranch, latitude: number, longitude: number) {
  return {
    ...branch,
    distanceKm: distanceKm(latitude, longitude, Number(branch.latitude), Number(branch.longitude)),
  };
}

function branchKey(branch: StoreBranch) {
  return `${branch.retailer_id}:${Number(branch.latitude).toFixed(4)}:${Number(branch.longitude).toFixed(4)}`;
}

function dedupeBranches(branches: StoreBranch[]) {
  const byKey = new Map<string, StoreBranch>();
  for (const branch of branches) {
    const key = branchKey(branch);
    const existing = byKey.get(key);
    if (!existing || String(existing.id).startsWith("mapy:")) byKey.set(key, branch);
  }
  return [...byKey.values()];
}

async function loadSupabaseBranches(latitude: number, longitude: number, radiusKm: number): Promise<SupabaseBranchLoad> {
  const supabaseUrl = (process.env.NEXT_PUBLIC_SUPABASE_URL ?? "").trim();
  // This endpoint reads an RLS-protected public table. Prefer the scoped
  // publishable key so a stale service-role secret cannot take the API down
  // after a disaster-recovery project switch.
  const supabaseKey = (
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_DEFAULT_KEY ??
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ??
    ""
  ).trim();
  if (!supabaseUrl || !supabaseKey) return { ok: false, rows: [] };

  const area = bbox(latitude, longitude, radiusKm);
  const rest = new URL(`${supabaseUrl.replace(/\/$/, "")}/rest/v1/store_branches`);
  rest.searchParams.set("select", "id,retailer_id,branch_name,address_line,city,postal_code,latitude,longitude,is_active");
  rest.searchParams.set("is_active", "eq.true");
  rest.searchParams.set("latitude", `gte.${area.minLat}`);
  rest.searchParams.append("latitude", `lte.${area.maxLat}`);
  rest.searchParams.set("longitude", `gte.${area.minLon}`);
  rest.searchParams.append("longitude", `lte.${area.maxLon}`);
  rest.searchParams.set("limit", "5000");

  try {
    const response = await fetch(rest, {
      headers: { apikey: supabaseKey, Authorization: `Bearer ${supabaseKey}` },
      cache: "no-store",
      signal: AbortSignal.timeout(SUPABASE_TIMEOUT_MS),
    });
    if (!response.ok) return { ok: false, rows: [] };
    return { ok: true, rows: (await response.json()) as StoreBranch[] };
  } catch {
    return { ok: false, rows: [] };
  }
}

function mapMapyEntity(entity: MapyEntity, retailer: RetailerDefinition): StoreBranch | null {
  const lat = Number(entity.position?.lat);
  const lon = Number(entity.position?.lon);
  if (!Number.isFinite(lat) || !Number.isFinite(lon) || !matchesRetailer(entity, retailer)) return null;

  const city = entity.regionalStructure?.find((entry) => entry.type === "regional.municipality")?.name ?? entity.location ?? null;
  return {
    id: `mapy:${retailer.id}:${lat.toFixed(6)}:${lon.toFixed(6)}`,
    retailer_id: retailer.id,
    branch_name: entity.name?.trim() || retailer.query,
    address_line: entity.label?.trim() || null,
    city,
    postal_code: entity.zip?.trim() || null,
    latitude: lat,
    longitude: lon,
    is_active: true,
  };
}

async function queryMapyArea(
  retailer: RetailerDefinition,
  area: BoundingBox,
  apiKey: string,
  depth = 0,
): Promise<StoreBranch[]> {
  const url = new URL("https://api.mapy.com/v1/geocode");
  url.searchParams.set("query", retailer.query);
  url.searchParams.set("lang", "cs");
  url.searchParams.set("type", "poi");
  url.searchParams.set("limit", String(MAPY_PAGE_LIMIT));
  url.searchParams.set("locality", `${area.minLon},${area.minLat},${area.maxLon},${area.maxLat}`);
  url.searchParams.set("apikey", apiKey);

  try {
    const response = await fetch(url, {
      cache: "no-store",
      headers: { Referer: (process.env.NEXT_PUBLIC_SITE_URL ?? "https://setrik.cz").replace(/\/$/, "/") },
      signal: AbortSignal.timeout(5000),
    });
    if (!response.ok) return [];

    const payload = (await response.json()) as { items?: MapyEntity[] };
    const items = payload.items ?? [];

    if (items.length >= MAPY_PAGE_LIMIT && depth < MAPY_MAX_SPLIT_DEPTH) {
      const children = await Promise.all(
        splitBoundingBox(area).map((child) => queryMapyArea(retailer, child, apiKey, depth + 1)),
      );
      return dedupeBranches(children.flat());
    }

    return items.flatMap((entity) => {
      const branch = mapMapyEntity(entity, retailer);
      return branch ? [branch] : [];
    });
  } catch {
    return [];
  }
}

async function loadMapyRetailer(
  retailer: RetailerDefinition,
  latitude: number,
  longitude: number,
  radiusKm: number,
  apiKey: string,
): Promise<StoreBranch[]> {
  return queryMapyArea(retailer, bbox(latitude, longitude, radiusKm), apiKey);
}

async function loadMapyBranches(latitude: number, longitude: number, radiusKm: number): Promise<StoreBranch[]> {
  const apiKey = (process.env.MAPY_API_KEY ?? "").trim();
  if (!apiKey) return [];
  const results = await Promise.all(
    RETAILERS.map((retailer) => loadMapyRetailer(retailer, latitude, longitude, radiusKm, apiKey)),
  );
  return dedupeBranches(results.flat());
}

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const latitude = Number(params.get("lat"));
  const longitude = Number(params.get("lon"));
  const radiusKm = Math.min(50, Math.max(0.1, Number(params.get("radius")) || 5));

  if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) {
    return NextResponse.json({ error: "invalid_coordinates", branches: [] }, { status: 400 });
  }

  const supabase = await loadSupabaseBranches(latitude, longitude, radiusKm);
  const area = bbox(latitude, longitude, radiusKm);
  const persisted =
    supabase.ok && supabase.rows.length > 0
      ? supabase.rows
      : recoveryBranchesInBoundingBox(area);
  if (!supabase.ok && persisted.length === 0) {
    return NextResponse.json(
      {
        error: "branches_primary_source_unavailable",
        branches: [],
        fallbackUsed: false,
        sources: { supabase: 0, mapy: 0, fallbackUsed: false, supabaseOk: false },
      },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  }
  const currentPoi = persisted.length === 0
    ? await loadMapyBranches(latitude, longitude, radiusKm)
    : [];

  const branches = dedupeBranches([...persisted, ...currentPoi])
    .filter((row) => Number.isFinite(Number(row.latitude)) && Number.isFinite(Number(row.longitude)))
    .map((row) => addDistance(row, latitude, longitude))
    .filter((row) => (row.distanceKm ?? Number.POSITIVE_INFINITY) <= radiusKm)
    .sort((a, b) => (a.distanceKm ?? 0) - (b.distanceKm ?? 0));

  const fallbackUsed = persisted.length === 0 && currentPoi.length > 0;
  return NextResponse.json(
    {
      branches,
      fallbackUsed,
      sources: {
        supabase: persisted.length,
        mapy: currentPoi.length,
        fallbackUsed,
        supabaseOk: true,
      },
    },
    { headers: { "Cache-Control": branches.length ? "private, max-age=60" : "no-store" } },
  );
}
