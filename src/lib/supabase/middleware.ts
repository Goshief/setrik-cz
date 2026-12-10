import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { isStoppedSupabaseUrl } from "@/lib/productionTrafficStop";

/**
 * Obnoví auth session z cookies (Supabase + Next.js).
 */
function authenticationRequired(request: NextRequest) {
  const response = request.nextUrl.pathname.startsWith("/api/")
    ? NextResponse.json({ error: "authentication_required" }, { status: 401 })
    : NextResponse.redirect(new URL("/prihlaseni", request.url));
  response.headers.set("cache-control", "private, no-store");
  return response;
}

export async function updateSession(request: NextRequest, requireUser = false) {
  let supabaseResponse = NextResponse.next({
    request,
  });

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key =
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ??
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_DEFAULT_KEY;

  if (!url || !key || isStoppedSupabaseUrl(url)) {
    return requireUser ? authenticationRequired(request) : supabaseResponse;
  }
  if (requireUser && !request.cookies.getAll().some(({ name }) => /^sb-.+-auth-token(?:\.\d+)?$/.test(name))) {
    return authenticationRequired(request);
  }

  const supabase = createServerClient(url, key, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(
        cookiesToSet: { name: string; value: string; options?: object }[],
      ) {
        cookiesToSet.forEach(({ name, value }) =>
          request.cookies.set(name, value),
        );
        supabaseResponse = NextResponse.next({
          request,
        });
        cookiesToSet.forEach(({ name, value, options }) =>
          supabaseResponse.cookies.set(name, value, options),
        );
      },
    },
  });

  if (requireUser) {
    const claims = await supabase.auth.getClaims().catch(() => null);
    if (claims?.error || !claims?.data?.claims.sub) {
      const response = authenticationRequired(request);
      supabaseResponse.cookies.getAll().forEach((cookie) => response.cookies.set(cookie));
      return response;
    }
    supabaseResponse.headers.set("cache-control", "private, no-store");
    return supabaseResponse;
  }

  // Auth refresh nesmí blokovat render veřejných stránek (např. "/").
  // Když Supabase chvíli neodpovídá, pokračujeme fail-open.
  await Promise.race([
    supabase.auth.getUser(),
    new Promise<never>((_, reject) =>
      setTimeout(() => reject(new Error("middleware auth timeout")), 1500),
    ),
  ]).catch(() => {
    // ignore: keep request flowing even when auth refresh is slow/unavailable
  });

  return supabaseResponse;
}
