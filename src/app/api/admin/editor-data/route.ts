import { NextResponse } from "next/server";
import { requireAdminApi } from "@/lib/admin-guard";
import { loadAdminEditorData } from "@/lib/loadAdminEditorData";

export async function GET(request: Request) {
  const guard = await requireAdminApi("/api/admin/editor-data", request);
  if (!guard.ok) return guard.response;

  try {
    const data = await loadAdminEditorData();
    return NextResponse.json(data, {
      headers: { "Cache-Control": "private, no-store, no-cache, must-revalidate" },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Katalog nabídek se nepodařilo načíst.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
