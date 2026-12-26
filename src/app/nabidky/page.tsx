import type { Metadata } from "next";
import { buildOfferSlug } from "@/lib/offerSlug";
import { resolveOfferPrice } from "@/domain/offers/priceModel";
import { formatStoreDisplayName } from "@/lib/storeDisplayName";
import { loadAllDemoSeoOffers } from "@/lib/akceLeafletOnly";
import { isPublicSeoIndexPage } from "@/lib/publicSeoPageIndex";
import { loadPublicSeoSnapshot } from "@/lib/publicSeoSnapshot";
import { formatOfferPackaging } from "@/lib/offerPackaging";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Aktuální a nadcházející letákové nabídky",
  description: "Přehled aktuálních letákových nabídek na Šetříku.",
  alternates: { canonical: "/nabidky" },
};

export default async function PublicOffersPage() {
  const today = new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Prague" }).format(new Date());
  const [source, pages] = await Promise.all([loadAllDemoSeoOffers(today), loadPublicSeoSnapshot()]);
  const products = pages.filter(p => isPublicSeoIndexPage(p, pages));
  const offers = source.map(o => ({ o, price: resolveOfferPrice(o, "display", today) })).filter(({ price }) => price.isPubliclyUsable && (price.validityState === "active" || price.validityState === "future") && price.effectivePrice != null);
  return (
    <section className="mx-auto w-full max-w-5xl px-4 py-10">
      <h1 className="text-3xl font-bold">Aktuální a nadcházející letákové nabídky</h1>
      <p>Celkem {offers.length} aktuálních a nadcházejících nabídek.</p>
      <p className="my-4">Testovací katalog Šetříku. Ceny nejsou ověřenými akcemi obchodů. Dostupnost a podmínky ověřte u prodejce.</p>
      <a className="font-semibold underline" href="/prihlaseni?registrace=1">Vytvořit účet v Šetříku</a>
      {offers.length === 0 ? <p className="my-6">Momentálně nejsou k dispozici ověřené nabídky.</p> :
        <ul className="my-6 grid gap-4 sm:grid-cols-2">
          {offers.map(({ o, price }) => (
            <li key={String(o.id)} className="rounded-xl border p-4">
              <h2 className="font-semibold"><a href={"/nabidky/verejne/" + encodeURIComponent(buildOfferSlug(o))}>{o.extracted_name || o.normalized_name}</a></h2>
              <p>{formatStoreDisplayName(o.store_id)}</p>
              <p>{formatOfferPackaging(o)}</p>
              <p className="font-bold">{new Intl.NumberFormat("cs-CZ", { style: "currency", currency: "CZK" }).format(price.effectivePrice!)}{price.requiresLoyaltyCard ? " s věrnostní kartou" : ""}</p>
              <p>Platnost: {String(o.valid_from)} – {String(o.valid_to)}</p>
            </li>
          ))}
        </ul>}
      {products.length > 0 && <nav aria-label="Katalog produktů" className="my-6"><h2 className="text-xl font-semibold">Katalog produktů a cen</h2><ul>{products.map(p => <li key={p.path}><a href={p.path}>{p.title.replace(/ v akci$/, "")}</a></li>)}</ul></nav>}
      <a className="underline" href="/prihlaseni?next=%2Fakce">Přihlásit se a zobrazit kompletní katalog</a>
    </section>
  );
}
