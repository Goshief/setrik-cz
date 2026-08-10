import { NextResponse } from "next/server";
import { requireAdminApi } from "@/lib/admin-guard";
import {
  fetchEditorialPreview,
  fetchEditorialPreviewItem,
} from "@/lib/fetchEditorialPreview";

export async function GET(request: Request) {
  const guard = await requireAdminApi("/api/admin/editorial-preview", request);
  if (!guard.ok) return guard.response;

  try {
    const url = new URL(request.url);
    const rawLimit = Number(url.searchParams.get("limit") ?? "12");
    const limit = Number.isFinite(rawLimit) ? Math.min(Math.max(1, rawLimit), 20) : 12;
    const entityKey = url.searchParams.get("entityKey");
    const queueItemId = url.searchParams.get("queueItemId");

    if ((entityKey && entityKey.trim()) || (queueItemId && queueItemId.trim())) {
      const previewItem = await fetchEditorialPreviewItem({
        entityKey,
        queueItemId,
      });
      if (!previewItem) {
        return NextResponse.json(
          { error: "Preview item was not found" },
          { status: 404 },
        );
      }
      return NextResponse.json(previewItem);
    }

    const preview = await fetchEditorialPreview(limit);
    return NextResponse.json(preview);
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "editorial preview failed";
    console.error("[/api/admin/editorial-preview] failed:", message);
    return NextResponse.json(
      { error: message },
      { status: 500 },
    );
  }
}
