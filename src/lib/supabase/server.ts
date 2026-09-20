import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { createResilientFetch } from "@/lib/supabase/resilientFetch";
import {
  getSupabaseAnonOrPublishableKeyFromEnv,
  getSupabaseUrlFromEnv,
} from "@/lib/supabaseEnv";

/**
 * Klient pro Server Components / Route Handlers — čte session z cookies.
 */
export async function createServerSupabaseClient() {
  const url = getSupabaseUrlFromEnv();
  const key = getSupabaseAnonOrPublishableKeyFromEnv();
  if (!url || !key) {
    throw new Error("Chybí NEXT_PUBLIC_SUPABASE_URL a klíč v .env.local");
  }

  const cookieStore = await cookies();

  return createServerClient(url, key, {
    global: {
      fetch: createResilientFetch(8_000),
    },
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(
        cookiesToSet: { name: string; value: string; options?: object }[],
      ) {
        try {
          cookiesToSet.forEach(({ name, value, options }) =>
            cookieStore.set(name, value, options),
          );
        } catch {
          /* set může selhat v Server Component bez mutace */
        }
      },
    },
  });
}
