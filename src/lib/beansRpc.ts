import { createBrowserSupabaseClient } from "@/lib/supabase/browser";

/**
 * +1 zrnko za přidání do sledovaných (max 1× denně — řeší server).
 * Volat jen po úspěšném INSERT do user_watchlist.
 */
export async function awardBeansForWatchlist(): Promise<void> {
  try {
    const supabase = createBrowserSupabaseClient();
    const { error } = await supabase.rpc("beans_on_watchlist_add");
    if (error) throw error;
  } catch (e) {
    console.warn("[beans] beans_on_watchlist_add:", e);
  }
}
