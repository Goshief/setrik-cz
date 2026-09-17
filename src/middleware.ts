import { type NextRequest } from "next/server";
import { NextResponse } from "next/server";
import {
  isProductionTrafficStopped,
  MAINTENANCE_HTML,
} from "@/lib/productionTrafficStop";
import { updateSession } from "@/lib/supabase/middleware";

function maintenanceResponse(request: NextRequest): NextResponse {
  const wantsJson =
    request.headers.get("accept")?.includes("application/json") ||
    request.nextUrl.pathname.startsWith("/api/");
  if (wantsJson) {
    return NextResponse.json(
      {
        ok: false,
        service: "setrik",
        supabase: "stopped",
        message:
          "Production traffic is stopped while the Supabase project recovers.",
      },
      {
        status: 503,
        headers: {
          "cache-control": "no-store, max-age=0",
          "retry-after": "3600",
        },
      },
    );
  }

  return new NextResponse(MAINTENANCE_HTML, {
    status: 503,
    headers: {
      "content-type": "text/html; charset=utf-8",
      "cache-control": "no-store, max-age=0",
      "retry-after": "3600",
    },
  });
}

export async function middleware(request: NextRequest) {
  if (isProductionTrafficStopped()) {
    return maintenanceResponse(request);
  }
  // Never block homepage render on auth middleware.
  if (request.nextUrl.pathname === "/") {
    return NextResponse.next();
  }
  return await updateSession(request);
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
