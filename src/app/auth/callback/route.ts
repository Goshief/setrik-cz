import { createServerClient } from "@supabase/ssr";
import type { SetAllCookies } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import {
  getSupabaseAnonOrPublishableKeyFromEnv,
  getSupabaseUrlFromEnv,
} from "@/lib/supabaseEnv";

function safeNextPath(nextRaw: string | null | undefined): string {
  const value = (nextRaw ?? "").trim();

  if (!value) return "/hledani";
  if (!value.startsWith("/")) return "/hledani";
  if (value.startsWith("//") || value.includes("\\")) return "/hledani";

  return value;
}

/**
 * OAuth / magic link — výměna `code` za session cookies.
 * Cookies se musí zapsat na objekt odpovědi přesměrování.
 */
export async function GET(request: NextRequest) {
  const url = getSupabaseUrlFromEnv();
  const key = getSupabaseAnonOrPublishableKeyFromEnv();
  const requestUrl = new URL(request.url);
  const code = requestUrl.searchParams.get("code");
  const nextPath = safeNextPath(requestUrl.searchParams.get("next"));

  if (!url || !key) {
    return NextResponse.redirect(
      new URL("/prihlaseni?error=config", requestUrl.origin),
    );
  }

  if (!code) {
    return NextResponse.redirect(
      new URL("/prihlaseni?error=auth", requestUrl.origin),
    );
  }

  const redirectTarget = new URL(nextPath, requestUrl.origin);
  const response = NextResponse.redirect(redirectTarget);

  const supabase = createServerClient(url, key, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet: Parameters<SetAllCookies>[0]) {
        cookiesToSet.forEach(({ name, value, options }) => {
          response.cookies.set(name, value, options);
        });
      },
    },
  });

  const { error } = await supabase.auth.exchangeCodeForSession(code);

  if (error) {
    return NextResponse.redirect(
      new URL(
        `/prihlaseni?error=auth&message=${encodeURIComponent(error.message)}`,
        requestUrl.origin,
      ),
    );
  }

  return response;
}
