import { type NextRequest } from "next/server";
import { NextResponse } from "next/server";
import {
  isProductionTrafficStopped,
  MAINTENANCE_HTML,
} from "@/lib/productionTrafficStop";
import { checkSession } from "@/lib/supabase/middleware";

const PUBLIC_BROWSE_PAGES = new Set([
  "/", "/akce", "/hledani", "/letaky", "/nabidky", "/slevy", "/obchody",
  "/podminky", "/soukromi", "/cookies", "/sitemap.xml", "/robots.txt",
]);
const PUBLIC_BROWSE_APIS = new Set([
  "/api/home/offers", "/api/akce/offers", "/api/letaky", "/api/letaky/pobocky",
  "/api/search/suggestions", "/api/assistant/offers",
]);
const SLUG = "[a-z0-9]+(?:-[a-z0-9]+)*";
const UUID = "[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}";
const PUBLIC_READ_PATTERNS = [
  new RegExp("^/letaky/" + UUID + "$", "i"),
  new RegExp("^/api/letaky/" + UUID + "/(?:cover|file|page|offers)$", "i"),
  new RegExp("^/(?:nabidky|produkt)/" + SLUG + "-[0-9]+$"),
  new RegExp("^/nabidky/verejne/" + SLUG + "-[0-9]+$"),
  new RegExp("^/nabidky/(?:produkty|skupiny)/" + SLUG + "$"),
  /^\/slevy\/[a-z0-9_-]+$/,
  /^\/obchody\/[a-z0-9_-]+(?:\/[a-z0-9_-]+)?$/i,
  /^\/(?:leaflet-covers|store-logos|category-images|product-types|icons)\/[a-z0-9_/-]+\.(?:webp|png|jpe?g|svg|ico)$/i,
  /^\/pdfjs\/pdf\.worker\.min\.mjs$/,
  /^\/_next\/image$/,
];
function isPublicBrowsePath(pathname: string) {
  return PUBLIC_BROWSE_PAGES.has(pathname) || PUBLIC_BROWSE_APIS.has(pathname) ||
    PUBLIC_READ_PATTERNS.some(pattern => pattern.test(pathname));
}

const PUBLIC_ACCESS_PATHS = new Set([
  "/prihlaseni", "/auth/callback", "/api/auth/login",
  "/favicon.ico", "/setrik-logo.svg", "/setrik-pwa-logo.svg",
  "/manifest.webmanifest", "/sw.js",
]);

function lockedResponse(request: NextRequest, unavailable = false) {
  const headers = { "cache-control": "private, no-store", "x-robots-tag": "noindex" };
  const status = unavailable ? 503 : 401;
  const message = unavailable ? "Přihlášení se teď nepodařilo ověřit." : "Vyžaduje se účet s ověřeným e-mailem.";
  const { pathname, search } = request.nextUrl;
  if (pathname === "/api" || pathname.startsWith("/api/") || request.headers.has("rsc") || !["GET", "HEAD"].includes(request.method)) {
    return NextResponse.json({ error: message }, { status, headers });
  }

  const next = encodeURIComponent(pathname + search);
  const login = "/prihlaseni?next=" + next;
  const registration = "/prihlaseni?registrace=1&amp;next=" + next;
  return new NextResponse(`<!doctype html>
<html lang="cs"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Přístup do Šetříku</title>
<style>
body{margin:0;min-height:100vh;display:grid;place-items:center;background:#edf7f1;color:#173a2b;font:16px system-ui,sans-serif}
main{box-sizing:border-box;width:min(92%,33rem);padding:2rem;background:#fff;border:1px solid #c9e4d4;border-radius:20px;box-shadow:0 14px 40px #133f2514}
img{width:48px;height:48px}h1{font-size:clamp(1.6rem,5vw,2.2rem);line-height:1.2}p{line-height:1.5}
nav{display:flex;flex-wrap:wrap;gap:.75rem;margin-top:1.5rem}a{border:1px solid #11743f;border-radius:10px;padding:.65rem 1rem;color:#0d5e34;font-weight:700;text-decoration:none}a:first-child{background:#11743f;color:white}a:focus-visible{outline:3px solid #16854a;outline-offset:3px}
</style></head><body><main><img src="/setrik-logo.svg" alt="Šetřík">${unavailable ? `<h1>${message}</h1><p>Zkus stránku za chvíli načíst znovu.</p><nav><a href="">Zkusit znovu</a></nav>` : `<h1>Tato funkce vyžaduje přihlášení</h1><p>Pro využití osobních funkcí se přihlas účtem s ověřeným e-mailem.</p><nav><a href="${login}">Přihlásit se</a><a href="${registration}">Vytvořit účet</a></nav>`}</main></body></html>`, {
    status,
    headers: { ...headers, "content-type": "text/html; charset=utf-8" },
  });
}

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

export async function middleware(request: NextRequest) {
  const canonicalRedirect = canonicalHostRedirect(request);
  if (canonicalRedirect) {
    return canonicalRedirect;
  }
  if (isProductionTrafficStopped()) {
    return maintenanceResponse(request);
  }
  const pathname = request.nextUrl.pathname.replace(/\/$/, "") || "/";
  if (["GET", "HEAD"].includes(request.method) && isPublicBrowsePath(pathname)) {
    const response = NextResponse.next();
    if (pathname === "/akce" && request.method === "GET" && !request.nextUrl.search) {
      response.headers.set("X-Akce-Public-Document", "1");
    }
    return response;
  }
  if (process.env.SETRIK_REQUIRE_VERIFIED_EMAIL === "true") {
    // The scheduled import authenticates independently with its existing secret.
    if (PUBLIC_ACCESS_PATHS.has(pathname) || (pathname === "/api/import" && request.method === "POST")) {
      return NextResponse.next();
    }
    const { response, verified, unavailable } = await checkSession(request, true);
    if (verified) {
      response.headers.set("cache-control", "private, no-store");
      return response;
    }
    const locked = lockedResponse(request, unavailable);
    for (const cookie of response.cookies.getAll()) locked.cookies.set(cookie);
    return locked;
  }

  const publicLeafletAsset = (request.method === "GET" || request.method === "HEAD") &&
    /^\/api\/letaky\/[0-9a-f-]{36}\/(?:cover|file)$/.test(pathname);
  if (pathname === "/" || publicLeafletAsset) return NextResponse.next();
  return (await checkSession(request)).response;
}

export const config = {
  matcher: [
    "/((?!_next/static/).*)",
  ],
};
