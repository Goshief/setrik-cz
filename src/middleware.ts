import { type NextRequest } from "next/server";
import { NextResponse } from "next/server";
import {
  isProductionTrafficStopped,
  MAINTENANCE_HTML,
} from "@/lib/productionTrafficStop";
import { updateSession } from "@/lib/supabase/middleware";

const CANONICAL_HOST = "setrik.cz";

function canonicalHostRedirect(request: NextRequest): NextResponse | null {
  if (request.nextUrl.hostname.toLowerCase() !== `www.${CANONICAL_HOST}`) {
    return null;
  }

  const destination = request.nextUrl.clone();
  destination.protocol = "https:";
  destination.hostname = CANONICAL_HOST;
  destination.port = "";
  return NextResponse.redirect(destination, 308);
}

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

const PRIVATE_MODE_PUBLIC_PATHS = new Set([
  "/prihlaseni",
  "/prihlaseni.html",
  "/auth/callback",
  "/api/auth/login",
  "/api/health",
  "/api/import",
  "/api/import/last",
  "/podminky",
  "/ochrana-osobnich-udaju",
  "/zasady-pouzivani-cookies",
  "/manifest.webmanifest",
  "/sw.js",
  "/robots.txt",
]);

export async function middleware(request: NextRequest) {
  const canonicalRedirect = canonicalHostRedirect(request);
  if (canonicalRedirect) {
    return canonicalRedirect;
  }
  if (isProductionTrafficStopped()) {
    return maintenanceResponse(request);
  }
  if (process.env.SETRIK_REGISTERED_ONLY === "true") {
    const pathname = request.nextUrl.pathname.replace(/\/$/, "") || "/";
    if (!PRIVATE_MODE_PUBLIC_PATHS.has(pathname)) {
      return updateSession(request, true);
    }
    return NextResponse.next();
  }
  // Never block homepage render on auth middleware.
  // Public leaflet asset handlers validate IDs and validity independently and
  // never depend on a user session. Avoid an auth API call for each card image/PDF.
  const publicLeafletAsset = (request.method === "GET" || request.method === "HEAD") &&
    /^\/api\/letaky\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\/(?:cover|file)$/.test(request.nextUrl.pathname);
  if (request.nextUrl.pathname === "/" || publicLeafletAsset) {
    return NextResponse.next();
  }
  return await updateSession(request);
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
