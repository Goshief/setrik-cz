import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { Cards } from "./Cards";

export const metadata: Metadata = { title: "Věrnostní karty" };
export const dynamic = "force-dynamic";

export default async function LoyaltyCardsPage() {
  const client = await createServerSupabaseClient();
  const { data: { user }, error: authError } = await client.auth.getUser();
  if (authError || !user?.email || !user.email_confirmed_at) redirect("/prihlaseni?next=%2Fmuj-ucet%2Fkarty");

  const { data: cards, error } = await client.from("loyalty_cards")
    .select("id, store, code, format").eq("user_id", user.id).order("store").order("id");

  return (
    <main className="mx-auto w-full max-w-5xl space-y-5 p-4 pb-14 sm:p-8">
      <Link href="/muj-ucet" className="font-semibold text-emerald-800">← Můj Šetřík</Link>
      <header className="rounded-3xl bg-emerald-950 px-6 py-8 text-white sm:px-10">
        <h1 className="text-3xl font-bold sm:text-4xl">Moje karty</h1>
        <p className="mt-2 text-emerald-100">Věrnostní karty připravené k použití u pokladny.</p>
      </header>
      {error ? <p role="alert">Karty se nepodařilo načíst. Zkus obnovit stránku.</p> : <Cards cards={cards ?? []} />}
    </main>
  );
}
