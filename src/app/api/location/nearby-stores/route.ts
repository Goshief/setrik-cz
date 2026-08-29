import { NextResponse } from "next/server";
import {
  NEARBY_BRANCH_QUERY_LIMIT,
  NEARBY_BRANCH_RESPONSE_LIMIT,
  parseNearbyLocationQuery,
} from "@/lib/locationApi";
import { boundingBoxForRadius, distanceKm } from "@/lib/location";
import { getSupabase } from "@/lib/supabaseClient";
import type { StoreBranchRow } from "@/lib/storeBranches";

export const dynamic = "force-dynamic";

const SELECT =
  "id,retailer_id,branch_name,address_line,city,postal_code,latitude,longitude,is_active";

export async function GET(request: Request) {
  const location = parseNearbyLocationQuery(new URL(request.url).searchParams);
  if (!location) {
    return NextResponse.json(
      { error: "Zadejte platnou polohu a okruh 0,1–50 km." },
      { status: 400 },
    );
  }

  const bounds = boundingBoxForRadius(location, location.radiusKm);
  try {
    const { data, error } = await getSupabase()
      .from("store_branches")
      .select(SELECT)
      .eq("is_active", true)
      .gte("latitude", bounds.minLatitude)
      .lte("latitude", bounds.maxLatitude)
      .gte("longitude", bounds.minLongitude)
      .lte("longitude", bounds.maxLongitude)
      .limit(NEARBY_BRANCH_QUERY_LIMIT);

    if (error) throw error;
    const stores = ((data ?? []) as unknown as StoreBranchRow[])
      .map((branch) => ({
        ...branch,
        latitude: Number(branch.latitude),
        longitude: Number(branch.longitude),
        distanceKm: distanceKm(location, {
          latitude: Number(branch.latitude),
          longitude: Number(branch.longitude),
        }),
      }))
      .filter(
        (branch) =>
          branch.is_active !== false &&
          Number.isFinite(branch.distanceKm) &&
          branch.distanceKm <= location.radiusKm,
      )
      .sort(
        (a, b) =>
          a.distanceKm - b.distanceKm ||
          String(a.branch_name ?? "").localeCompare(
            String(b.branch_name ?? ""),
            "cs",
          ),
      )
      .slice(0, NEARBY_BRANCH_RESPONSE_LIMIT);

    return NextResponse.json(
      { stores },
      {
        headers: {
          "Cache-Control": "private, max-age=30",
        },
      },
    );
  } catch {
    return NextResponse.json(
      { error: "Obchody v okolí se nepodařilo načíst." },
      { status: 503 },
    );
  }
}
