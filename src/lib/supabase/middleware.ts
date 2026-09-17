import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { isStoppedSupabaseUrl } from "@/lib/productionTrafficStop";
import { createResilientFetch } from "@/lib/supabase/resilientFetch";

/**
 * Obnoví auth session z cookies (Supabase + Next.js).
 */
export async function updateSession(request: NextRequest) {
  let supabaseResponse = NextResponse.next({
    request,
  });

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key =
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ??
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_DEFAULT_KEY;

  if (!url || !key || isStoppedSupabaseUrl(url)) {
    return supabaseResponse;
  }

  const supabase = createServerClient(url, key, {
    global: {
      fetch: createResilientFetch(1_500),
    },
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
