import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { AccountProfileForm } from "./AccountProfileForm";

export const metadata: Metadata = { title: "Můj Šetřík" };
export const dynamic = "force-dynamic";
const currency = new Intl.NumberFormat("cs-CZ", { style: "currency", currency: "CZK" });

export default async function AccountPage() {
  const client = await createServerSupabaseClient();
  const { data: { user }, error } = await client.auth.getUser();
  if (error || !user?.email || !user.email_confirmed_at) redirect("/prihlaseni?next=%2Fmuj-ucet");

  const { data: watches, error: watchesError } = await client.from("price_watches")
    .select("id, product_name, target_price").eq("user_id", user.id).order("product_name").limit(20);
  const name = typeof user.user_metadata?.display_name === "string" ? user.user_metadata.display_name : "";

  return (
    <div className="mx-auto w-full max-w-5xl space-y-6 p-4 pb-14 sm:p-8">
      <header className="rounded-3xl bg-emerald-950 px-6 py-8 text-white sm:px-10">
        <h1 className="text-3xl font-bold sm:text-4xl">Můj Šetřík</h1>
        <p className="mt-2 text-emerald-100">Účet, nákupy a Zrnka na jednom místě.</p>
      </header>
      <nav aria-label="Můj Šetřík" className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Link className="rounded-xl border border-emerald-200 bg-white p-4 font-semibold text-emerald-950" href="/muj-ucet/karty">Věrnostní karty</Link>
        <Link className="rounded-xl border border-emerald-200 bg-white p-4 font-semibold text-emerald-950" href="/zrnka">Zrnka</Link>
        <a className="rounded-xl border border-emerald-200 bg-white p-4 font-semibold text-emerald-950" href="#hlidace">Hlídače cen</a>
        <Link className="rounded-xl border border-emerald-200 bg-white p-4 font-semibold text-emerald-950" href="/muj-nakupni-seznam">Nákupní seznam</Link>
      </nav>
      <div className="grid items-start gap-5 md:grid-cols-2">
        <section className="rounded-2xl border border-emerald-100 bg-white p-6" aria-labelledby="profile-title">
          <h2 id="profile-title" className="mb-4 text-xl font-bold">Osobní údaje</h2>
          <AccountProfileForm email={user.email} name={name} />
        </section>
        <section id="hlidace" className="scroll-mt-24 rounded-2xl border border-emerald-100 bg-white p-6" aria-labelledby="watch-title">
          <h2 id="watch-title" className="mb-4 text-xl font-bold">Hlídače cen</h2>
          {watchesError ? <p role="status">Hlídače se nepodařilo načíst.</p> : watches?.length ? (
            <ul className="divide-y divide-emerald-100">
              {watches.map((watch) => (
                <li key={watch.id} className="flex flex-wrap justify-between gap-2 py-3">
                  <span>{watch.product_name || "Sledovaný produkt"}</span>
                  <strong>{currency.format(Number(watch.target_price))}</strong>
                </li>
              ))}
            </ul>
          ) : <p>Zatím nemáš žádný hlídač ceny.</p>}
        </section>
      </div>
    </div>
  );
}
