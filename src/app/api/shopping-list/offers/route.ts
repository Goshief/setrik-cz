import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

/**
 * P0 incident containment: do not expose the complete shopping-list matching
 * catalog publicly. The prior route returned up to 2,000 offer rows and its
 * recovery path could return another large, unbounded snapshot.
 *
 * Restore only after introducing a server-side, user-scoped, rate-limited
 * matching endpoint that returns the minimum public product fields.
 */
export async function GET() {
  return NextResponse.json(
    { error: "Hromadné načítání nabídek je dočasně nedostupné.", offers: [], unavailable: true },
    {
      status: 410,
      headers: {
        "Cache-Control": "no-store",
        "X-Content-Type-Options": "nosniff",
      },
    },
  );
}
