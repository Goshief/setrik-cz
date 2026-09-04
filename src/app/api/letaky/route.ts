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

const UNAVAILABLE_CACHE = "public, max-age=0, s-maxage=10";
const EMPTY_CACHE = UNAVAILABLE_CACHE;
const LIVE_CACHE = `public, max-age=0, s-maxage=${ACTIVE_LEAFLETS_REVALIDATE_SECONDS}, stale-while-revalidate=1800`;

function parseLimit(request: Request): number {
  const raw = new URL(request.url).searchParams.get("limit");
  const parsed = Number.parseInt(raw ?? "", 10);
  if (!Number.isFinite(parsed) || parsed <= 0) {
    return ACTIVE_LEAFLET_READ_LIMIT;
  }
  return Math.min(parsed, ACTIVE_LEAFLET_READ_LIMIT);
}

/** Copy only the public ActiveLeaflet DTO so storage/service-role fields cannot leak. */
function toPublicLeafletPayload(leaflet: ActiveLeaflet): ActiveLeaflet {
  return {
    id: leaflet.id,
    retailerId: leaflet.retailerId,
    retailerName: leaflet.retailerName,
    title: leaflet.title,
    validFrom: leaflet.validFrom,
    validTo: leaflet.validTo,
    validLabel: leaflet.validLabel,
    href: leaflet.href,
    coverHref: leaflet.coverHref,
    sourceUrl: leaflet.sourceUrl,
    pageCount: leaflet.pageCount,
    mimeKind: leaflet.mimeKind,
    hasStoredDocument: leaflet.hasStoredDocument,
  };
}

function jsonResponse(
  body: ActiveLeafletsApiResponse,
  status: number,
  cacheControl: string,
) {
  return NextResponse.json(body, {
    status,
    headers: { "Cache-Control": cacheControl },
  });
}

function unavailableResponse() {
  return jsonResponse(
    { leaflets: [], unavailable: true },
    503,
    UNAVAILABLE_CACHE,
  );
}

export async function GET(request: Request) {
  const limit = parseLimit(request);

  try {
    const loaded = await loadActiveLeaflets();
    if (loaded.kind !== "ok") {
      return unavailableResponse();
    }

    const leaflets = selectRenderableHomeLeaflets(loaded.leaflets, limit).map(
      toPublicLeafletPayload,
    );
    const body: ActiveLeafletsApiResponse = { leaflets, unavailable: false };
    return jsonResponse(
      body,
      200,
      leaflets.length === 0 ? EMPTY_CACHE : LIVE_CACHE,
    );
  } catch {
    return unavailableResponse();
  }
}
