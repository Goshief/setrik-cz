import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { Cards } from "./Cards";
import { partnerLink } from "./catalog";

export const metadata: Metadata = { title: "Věrnostní karty" };
export const dynamic = "force-dynamic";

export default async function LoyaltyCardsPage() {
  const client = await createServerSupabaseClient();
  const { data: { user }, error: authError } = await client.auth.getUser();
  if (authError || !user?.email || !user.email_confirmed_at) redirect("/prihlaseni?next=%2Fmuj-ucet%2Fkarty");

  const { data: cards, error } = await client.from("loyalty_cards")
    .select("id, store, code, format").eq("user_id", user.id).order("store").order("id");

  const context = await getCloudflareContext({ async: true }).catch(() => undefined);
  const env = context?.env as { ROHLIK_AFFILIATE_URL?: string } | undefined;
  const rohlikLink = partnerLink(env?.ROHLIK_AFFILIATE_URL ?? process.env.ROHLIK_AFFILIATE_URL);

  return (
    <div className="mx-auto w-full max-w-5xl space-y-5 px-4 pb-14 pt-6 sm:px-8 sm:pt-8">
      <Link href="/muj-ucet" className="font-semibold text-emerald-800">← Můj Šetřík</Link>
      {error ? <div><h1 className="text-4xl font-black">Moje karty</h1><p role="alert">Karty se nepodařilo načíst. Zkus obnovit stránku.</p></div> : <Cards cards={cards ?? []} rohlikLink={rohlikLink} />}
    </div>
  );
}
