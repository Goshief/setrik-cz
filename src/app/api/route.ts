import { NextResponse } from "next/server";

/** Do not publicly enumerate internal API and admin routes. */
export async function GET() {
  return NextResponse.json(
    { error: "Not found" },
    { status: 404, headers: { "Cache-Control": "no-store" } },
  );
}
