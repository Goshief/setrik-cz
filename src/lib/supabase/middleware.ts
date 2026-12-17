import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { isStoppedSupabaseUrl } from "@/lib/productionTrafficStop";

/**
 * Obnoví auth session z cookies (Supabase + Next.js).
 */
export async function checkSession(request: NextRequest, requireVerified = false) {
  let supabaseResponse = NextResponse.next({
    request,
  });

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key =
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ??
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_DEFAULT_KEY;

  if (!url || !key || isStoppedSupabaseUrl(url)) {
    return { response: supabaseResponse, verified: false };
  }

  if (requireVerified && !request.cookies.getAll().some(({ name }) => /^sb-.+-auth-token(?:\.\d+)?$/.test(name))) {
    return { response: supabaseResponse, verified: false };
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

  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const { data, error } = await Promise.race([
      supabase.auth.getUser(),
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new Error("middleware auth timeout")), requireVerified ? 10000 : 1500);
      }),
    ]);
    // A slow or unavailable auth server does not establish that the session expired.
    if (error && (error.name === "AuthRetryableFetchError" ||
        error.status === 0 || error.status === 408 || error.status === 429 ||
        (error.status ?? 0) >= 500)) {
      return { response: supabaseResponse, verified: false, unavailable: true };
    }
    return { response: supabaseResponse, verified: !error && Boolean(data.user?.email && data.user.email_confirmed_at) };
  } catch {
    return { response: supabaseResponse, verified: false, unavailable: true };
  } finally {
    clearTimeout(timer);
  }
}
