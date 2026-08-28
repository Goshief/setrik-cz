import { type NextRequest } from "next/server";
import { NextResponse } from "next/server";
import {
  adminGuestLoginPath,
  shouldBounceAdminGuest,
} from "@/lib/adminGuestRedirect";
import { updateSession } from "@/lib/supabase/middleware";
import { hasSupabaseBrowserSessionCookie } from "@/lib/supabase/sessionCookie";

export async function middleware(request: NextRequest) {
  // Never block homepage render on auth middleware.
  if (request.nextUrl.pathname === "/") {
    return NextResponse.next();
  }

  // Guests must not enter the dynamic /admin RSC tree: on Cloudflare Workers
  // that stream stalls at "Načítání…" instead of completing the login redirect.
  if (
    shouldBounceAdminGuest(
      request.nextUrl.pathname,
      hasSupabaseBrowserSessionCookie(request),
    )
  ) {
    const loginPath = adminGuestLoginPath(
      request.nextUrl.pathname,
      request.nextUrl.searchParams,
    );
    return NextResponse.redirect(new URL(loginPath, request.url));
  }

  return await updateSession(request);
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
