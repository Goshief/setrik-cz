import { NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";

const noStore = { "Cache-Control": "private, no-store" };
function reply(body: Record<string, unknown>, status = 200) {
  return NextResponse.json(body, { status, headers: noStore });
}

async function account() {
  const client = await createServerSupabaseClient();
  const { data: { user }, error } = await client.auth.getUser();
  return { client, user: error || !user?.email_confirmed_at ? null : user };
}

export async function GET() {
  try {
    const { client, user } = await account();
    if (!user) return reply({ error: "Pro sledování se přihlas." }, 401);
    const { data, error } = await client.from("watchlist_items").select("baseline_offer_id")
      .eq("user_id", user.id).eq("muted", false);
    if (error) return reply({ error: "Sledované nabídky se nepodařilo načíst." }, 503);
    return reply({ ids: data.map((item) => item.baseline_offer_id).filter(Boolean) });
  } catch {
    return reply({ error: "Sledované nabídky se nepodařilo načíst." }, 503);
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => null);
    const key = body?.id;
    const watch = body?.watch;
    if (typeof key !== "string" || !/^[\w-]{1,80}$/.test(key) || typeof watch !== "boolean") {
      return reply({ error: "Neplatná nabídka." }, 400);
    }
    const { client, user } = await account();
    if (!user) return reply({ error: "Pro sledování se přihlas." }, 401);
    if (!watch) {
      const { error } = await client.from("watchlist_items").delete()
        .eq("user_id", user.id).eq("baseline_offer_id", key);
      if (error) return reply({ error: "Sledování se nepodařilo zrušit." }, 503);
      return reply({ saved: false, awarded: false });
    }
    const { error } = await client.from("watchlist_items").upsert({
      id: user.id + ":" + key,
      user_id: user.id,
      tracked_entity: { offer_id: key },
      baseline_offer_id: key,
      label: key,
      muted: false,
    }, { onConflict: "id" });
    if (error) return reply({ error: "Sledování se nepodařilo uložit." }, 503);
    const result = await client.rpc("beans_on_watchlist_add");
    if (result.error || result.data?.ok !== true) {
      return reply({ saved: true, awarded: false, rewardPending: true });
    }
    return reply({ saved: true, awarded: result.data.awarded === true });
  } catch {
    return reply({ error: "Sledování se nepodařilo uložit." }, 503);
  }
}
