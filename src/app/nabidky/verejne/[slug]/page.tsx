import Link from "next/link";
import type { Metadata } from "next";
import { cache } from "react";
import { notFound, permanentRedirect } from "next/navigation";
import { loadOfferDetailById } from "@/lib/loadOfferDetail";
import { parseOfferIdFromSlugParam } from "@/lib/offerSlug";
import { resolveOfferPrice } from "@/domain/offers/priceModel";
import { todayYmdInPrague } from "@/lib/pragueDate";
import { resolveApprovedPublicProductPathForOffer } from "@/lib/publicSeoSnapshot";

export const dynamic = "force-dynamic";
type Props = { params: Promise<{ slug: string }> };
const load = cache(async (slug: string) => {
  const id = parseOfferIdFromSlugParam(slug);
  if (!id) notFound();
  const stablePath = await resolveApprovedPublicProductPathForOffer(id);
  if (stablePath) permanentRedirect(stablePath);
  const today = todayYmdInPrague();
  const result = await loadOfferDetailById(id, today, true);
  if (result.kind === "error") throw new Error("PUBLIC_OFFER_LOAD_FAILED");
  if (result.kind !== "found") notFound();
  const vm = result.viewModel;
  const price = resolveOfferPrice(vm.shopping.offer, "display", today);
  if (!price.isPubliclyUsable || (price.validityState !== "active" && price.validityState !== "future") || price.effectivePrice == null) notFound();
  const canonical = "/nabidky/verejne/" + encodeURIComponent(vm.identity.canonicalSlug);
  if (slug !== vm.identity.canonicalSlug) permanentRedirect(canonical);
  return { name: vm.identity.name, store: vm.identity.storeName, packaging: vm.identity.packaging, from: vm.validity.validFrom, to: vm.validity.validTo, price: price.effectivePrice, loyalty: price.requiresLoyaltyCard, canonical };
});
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const offer = await load((await params).slug);
  return { title: offer.name + " – " + offer.store, description: "Orientační letáková nabídka: " + offer.name + " v obchodě " + offer.store + ". Cena a platnost nabídky.", alternates: { canonical: offer.canonical } };
}
export default async function PublicOfferDetail({ params }: Props) {
  const offer = await load((await params).slug);
  return <section className="mx-auto w-full max-w-3xl px-4 py-10">
    <Link href="/nabidky" prefetch={false}>Přehled nabídek</Link>
    <h1 className="my-4 text-3xl font-bold">{offer.name} – {offer.store}</h1>
    <p>{offer.packaging}</p>
    <p className="text-xl font-bold">{new Intl.NumberFormat("cs-CZ", { style: "currency", currency: "CZK" }).format(offer.price)}{offer.loyalty ? " s věrnostní kartou" : ""}</p>
    <p>Platnost: {offer.from} – {offer.to}</p>
    <p className="my-4">Testovací katalog Šetříku. Orientační letáková cena. Dostupnost a podmínky ověřte u prodejce.</p>
    <a href="/prihlaseni?next=%2Fakce">Přihlásit se do Šetříku</a>
  </section>;
}
