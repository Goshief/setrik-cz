import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

/**
 * P0 incident containment: the previous unauthenticated endpoint returned
 * up to 2,000 offer rows, duplicating the disabled public catalog export.
 * A scoped shopping-plan API must replace it before restoration.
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
