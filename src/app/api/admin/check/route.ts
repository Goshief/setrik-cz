import { NextResponse } from "next/server";
import { requireAdminApi } from "@/lib/admin-guard";

export async function GET(request: Request) {
  const guard = await requireAdminApi("/api/admin/check", request);
  if (!guard.ok) return guard.response;

  return NextResponse.json(
    {
      ok: true,
      user: {
        id: guard.user.id,
        email: guard.user.email ?? null,
      },
      correlationId: guard.correlationId,
    },
    {
      headers: {
        "Cache-Control": "private, no-store, no-cache, must-revalidate",
        "X-Correlation-Id": guard.correlationId,
      },
    },
  );
}
