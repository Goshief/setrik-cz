import { NextResponse } from "next/server";
import {
  ACTIVE_LEAFLET_READ_LIMIT,
  ACTIVE_LEAFLETS_REVALIDATE_SECONDS,
  selectRenderableHomeLeaflets,
  type ActiveLeaflet,
} from "@/lib/activeLeaflet";
import { loadActiveLeaflets } from "@/lib/loadActiveLeaflets";

export const dynamic = "force-dynamic";

export type ActiveLeafletsApiResponse = {
  leaflets: ActiveLeaflet[];
  unavailable: boolean;
};

export async function GET(request: Request) {
  const url = new URL(request.url);
  const limitRaw = Number.parseInt(url.searchParams.get("limit") ?? "", 10);
  const limit =
    Number.isFinite(limitRaw) && limitRaw > 0
      ? Math.min(limitRaw, ACTIVE_LEAFLET_READ_LIMIT)
      : undefined;

  const loaded = await loadActiveLeaflets();
  if (loaded.kind === "unavailable") {
    const body: ActiveLeafletsApiResponse = { leaflets: [], unavailable: true };
    return NextResponse.json(body, {
      status: 503,
      headers: { "Cache-Control": "public, max-age=0, s-maxage=10" },
    });
  }

  const leaflets = selectRenderableHomeLeaflets(
    loaded.leaflets,
    limit ?? ACTIVE_LEAFLET_READ_LIMIT,
  );
  const body: ActiveLeafletsApiResponse = { leaflets, unavailable: false };
  const cacheControl =
    leaflets.length === 0
      ? "public, max-age=0, s-maxage=10"
      : `public, max-age=0, s-maxage=${ACTIVE_LEAFLETS_REVALIDATE_SECONDS}, stale-while-revalidate=1800`;
  return NextResponse.json(body, { headers: { "Cache-Control": cacheControl } });
}
