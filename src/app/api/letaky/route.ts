import { NextResponse } from "next/server";
import {
  ACTIVE_LEAFLETS_REVALIDATE_SECONDS,
  ACTIVE_LEAFLET_HOME_LIMIT,
  ACTIVE_LEAFLET_READ_LIMIT,
} from "@/lib/activeLeaflet";
import { loadActiveLeaflets } from "@/lib/loadActiveLeaflets";

function parseLimit(value: string | null): number {
  if (!value) return ACTIVE_LEAFLET_READ_LIMIT;
  const parsed = Number.parseInt(value, 10);
  if (!Number.isFinite(parsed)) return ACTIVE_LEAFLET_READ_LIMIT;
  return Math.max(0, Math.min(ACTIVE_LEAFLET_READ_LIMIT, parsed));
}

export async function GET(request: Request) {
  const url = new URL(request.url);
  const rawLimit = url.searchParams.get("limit");
  const limit = rawLimit === "home" ? ACTIVE_LEAFLET_HOME_LIMIT : parseLimit(rawLimit);
  const result = await loadActiveLeaflets({ limit });

  return NextResponse.json(result, {
    status: result.unavailable ? 503 : 200,
    headers: {
      "Cache-Control": result.unavailable
        ? "no-store"
        : `public, s-maxage=${ACTIVE_LEAFLETS_REVALIDATE_SECONDS}, stale-while-revalidate=60`,
      "Content-Type": "application/json; charset=utf-8",
    },
  });
}
