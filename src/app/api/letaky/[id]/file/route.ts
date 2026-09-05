import { NextResponse } from "next/server";
import { isHttpUrl, isLeafletDocumentId } from "@/lib/activeLeaflet";
import { resolveLeafletFileUrl } from "@/lib/leafletDocumentAccess";
import { loadActiveLeafletById } from "@/lib/loadActiveLeaflets";

export const dynamic = "force-dynamic";

type RouteContext = { params: Promise<{ id: string }> };
type FileErrorCode = "not_found" | "missing_document" | "unavailable";

function jsonError(error: FileErrorCode, status: number) {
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

function fixtureResponse(body: Buffer, contentType: string) {
  return new NextResponse(new Uint8Array(body), {
    status: 200,
    headers: {
      "Content-Type": contentType,
      "Cache-Control": "private, no-store",
    },
  });
}

export async function GET(_request: Request, context: RouteContext) {
  const { id } = await context.params;
  if (!isLeafletDocumentId(id)) {
    return jsonError("not_found", 404);
  }

  if (process.env.NODE_ENV === "development") {
    const { getDevLeafletFixtureFile } = await import("@/lib/devLeafletFixtures");
    const fixture = getDevLeafletFixtureFile(id);
    if (fixture) return fixtureResponse(fixture.body, fixture.contentType);
  }

  try {
    const loaded = await loadActiveLeafletById(id);
    if (loaded.kind === "unavailable") {
      return jsonError("unavailable", 503);
    }
    if (loaded.kind === "not_found") {
      return jsonError("not_found", 404);
    }

    const file = await resolveLeafletFileUrl(loaded.document);
    if (file.kind === "ok") {
      if (!isHttpUrl(file.url)) {
        return jsonError("unavailable", 500);
      }
      return NextResponse.redirect(file.url, {
        status: 302,
        headers: {
          "Cache-Control": "private, no-store",
        },
      });
    }
    if (file.kind === "unavailable") {
      return jsonError("unavailable", 503);
    }
    if (file.kind === "error") {
      return jsonError("unavailable", 500);
    }
    return jsonError("missing_document", 404);
  } catch {
    return jsonError("unavailable", 500);
  }
}
