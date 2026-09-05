import { NextResponse } from "next/server";
import { isHttpUrl, isLeafletDocumentId } from "@/lib/activeLeaflet";
import { resolveLeafletCoverUrl } from "@/lib/leafletDocumentAccess";
import { loadActiveLeafletById } from "@/lib/loadActiveLeaflets";

export const dynamic = "force-dynamic";

type RouteContext = { params: Promise<{ id: string }> };

function jsonError(error: "not_found" | "missing_cover" | "unavailable", status: number) {
  return NextResponse.json(
    { error },
    {
      status,
      headers: {
        "Cache-Control": "private, no-store",
      },
    },
  );
}

export async function GET(_request: Request, context: RouteContext) {
  const { id } = await context.params;
  if (!isLeafletDocumentId(id)) {
    return jsonError("not_found", 404);
  }

  if (process.env.NODE_ENV === "development") {
    const { getDevLeafletFixtureCover } = await import("@/lib/devLeafletFixtures");
    const fixture = getDevLeafletFixtureCover(id);
    if (fixture) {
      return new NextResponse(new Uint8Array(fixture.body), {
        status: 200,
        headers: {
          "Content-Type": fixture.contentType,
          "Cache-Control": "private, no-store",
        },
      });
    }
  }

  const loaded = await loadActiveLeafletById(id);
  if (loaded.kind === "unavailable") {
    return jsonError("unavailable", 503);
  }
  if (loaded.kind === "not_found") {
    return jsonError("not_found", 404);
  }

  const coverUrl = await resolveLeafletCoverUrl(loaded.document);
  if (!coverUrl || !isHttpUrl(coverUrl)) {
    return jsonError("missing_cover", 404);
  }

  return NextResponse.redirect(coverUrl, {
    status: 302,
    headers: {
      "Cache-Control": "private, no-store",
    },
  });
}
