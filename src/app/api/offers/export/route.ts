import { NextResponse } from "next/server";

/**
 * Emergency incident containment: no CSV dataset export for any user,
 * including admins. Do not restore without a documented access policy.
 */
export async function GET() {
  return NextResponse.json(
    { error: "Export dat není dostupný." },
    {
      status: 410,
      headers: {
        "Cache-Control": "no-store",
        "X-Content-Type-Options": "nosniff",
      },
    },
  );
}
