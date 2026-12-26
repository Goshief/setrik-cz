import { enforcePublicCatalogBudget } from "@/lib/publicCatalogBudget";
import { NextResponse } from "next/server";
import { ACTIVE_LEAFLET_HOME_LIMIT } from "@/lib/activeLeaflet";
import { loadActiveLeaflets } from "@/lib/loadActiveLeaflets";

export async function GET(request: Request) {
  const limited = await enforcePublicCatalogBudget(request, "home");
  if (limited) return limited;
  const value = new URL(request.url).searchParams.get("limit");
  const limit = value === "home" ? ACTIVE_LEAFLET_HOME_LIMIT : value ? Number(value) : undefined;
  const result = await loadActiveLeaflets({ limit: Number.isFinite(limit) ? Number(limit) : undefined });
  return NextResponse.json(result, {
    status: result.unavailable ? 503 : 200,
    headers: { "Cache-Control": result.unavailable ? "no-store" : "public, s-maxage=900, stale-while-revalidate=60" },
  });
}
