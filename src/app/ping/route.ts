import { NextResponse } from "next/server";

/** GET /ping — bez DB, bez RSC; ověří, že na portu běží tento Next (ne jiná aplikace). */
export function GET() {
  return NextResponse.json(
    { ok: true, app: "setrik", ts: new Date().toISOString() },
    { headers: { "Cache-Control": "no-store" } },
  );
}
