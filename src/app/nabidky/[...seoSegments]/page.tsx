import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Link from "next/link";
import { loadSeoPageOffers, loadStableSeoProductOffers, loadStableSeoOffersForProducts } from "@/lib/publicSeoCatalog";
import { loadPublicSeoSnapshot } from "@/lib/publicSeoSnapshot";
import { isPublicSeoIndexPage } from "@/lib/publicSeoPageIndex";
import { isIndexableProductionSite, siteOrigin } from "@/lib/siteUrl";
import { serializeJsonLd } from "@/lib/offerDetailSeo";
import { loadPublicSeoAliases } from "@/lib/publicSeoAliases";
import { aliasKey } from "@/lib/seoAliasRules";

export const dynamic = "force-dynamic";
type Props = { params: Promise<{ seoSegments: string[] }> };

async function resolvePage(params: Props["params"]) {
  const { seoSegments } = await params;
  if (!seoSegments.every(s => /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(s))) notFound();
  const path = "/nabidky/" + seoSegments.join("/");
  const pages = await loadPublicSeoSnapshot();
  const page = pages.find(p => p.path === path);
  if (!page) notFound();
  return page;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const page = await resolvePage(params);
  const indexable = isPublicSeoIndexPage(page, await loadPublicSeoSnapshot()) && isIndexableProductionSite();
  const title = page.kind === "product" || page.kind === "family" ? page.title.replace(/ v akci$/, "") + " – ceny a nabídky" : page.title;
  return { title, description: title + " na Šetříku. Letákové nabídky, platnost a historie cen.", alternates: { canonical: page.path }, robots: { index: indexable, follow: indexable } };
}

function SeoStructuredData({ name, path, current }: { name: string; path: string; current: readonly { price: number }[] }) {
  const origin = siteOrigin();
  const url = new URL(path, origin).href;
  const prices = current.map(o => o.price).filter(price => Number.isFinite(price) && price > 0);
  const breadcrumbs = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Domů", item: new URL("/", origin).href },
      { "@type": "ListItem", position: 2, name: "Katalog produktů", item: new URL("/nabidky", origin).href },
      { "@type": "ListItem", position: 3, name, item: url },
    ],
  };
  const product = {
    "@context": "https://schema.org",
    "@type": "Product",
    name,
    url,
    offers: {
      "@type": "AggregateOffer",
      lowPrice: Math.min(...prices),
      highPrice: Math.max(...prices),
      offerCount: prices.length,
      priceCurrency: "CZK",
    },
  };
  return <>
    <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeJsonLd(breadcrumbs) }} />
    {prices.length > 0 && <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeJsonLd(product) }} />}
  </>;
}

export default async function SeoPage({ params }: Props) {
  const page = await resolvePage(params);
  if (page.kind === "product" && page.productIds.length === 1) {
    const [offers,aliases] = await Promise.all([loadStableSeoProductOffers(page.productIds[0]!),loadPublicSeoAliases("product",page.path.split("/").pop()!)]);
    const current = offers.filter(o => o.state !== "expired");
    const history = offers.filter(o => o.state === "expired").slice(0, 10);
    const currency = new Intl.NumberFormat("cs-CZ", { style: "currency", currency: "CZK" });
    const name = page.title.replace(/ v akci$/, "");
    return <main className="mx-auto max-w-3xl p-6">
      <SeoStructuredData name={name} path={page.path} current={current} />
      <Link href="/nabidky" prefetch={false}>Katalog produktů</Link>
      <h1 className="my-4 text-2xl font-bold">{name} – ceny a nabídky</h1>
      {aliases.length > 0 && <p>Další názvy: {aliases.join(", ")}.</p>}
      <p>Katalog nabídek Šetříku. Orientační letákové ceny a dostupnost ověřte u prodejce.</p>
      <h2 className="mt-6 text-xl font-semibold">Aktuální a nadcházející nabídky</h2>
      {current.length === 0 ? <p>Momentálně nejsou k dispozici další platné nabídky. Stránka produktu zůstává k dispozici.</p> :
        <ul className="my-4 grid gap-4 sm:grid-cols-2">{current.map(o => <li key={o.id} className="rounded-xl border p-4">
          <h3 className="font-semibold">{o.store} · {o.pack}</h3>
          <p>{o.state === "future" ? "Nadcházející nabídka" : "Aktuální nabídka"}</p>
          <p className="font-bold">{currency.format(o.price)}{o.loyalty ? " s věrnostní kartou" : ""}</p>
          <p>Platnost: {o.validFrom} – {o.validTo}</p>
        </li>)}</ul>}
      {history.length > 0 && <section className="my-6">
        <h2 className="text-xl font-semibold">Dřívější letákové ceny (již neplatí)</h2>
        <ul>{history.map(o => <li key={o.id}>{o.store} · {o.pack} · {currency.format(o.price)}{o.loyalty ? " s věrnostní kartou" : ""} · {o.validFrom} – {o.validTo}</li>)}</ul>
      </section>}
      <a className="my-4 inline-block font-semibold underline" href="/prihlaseni?registrace=1">Vytvořit účet v Šetříku a porovnávat ceny</a>
    </main>;
  }
  if (page.kind === "family") {
    const pages = await loadPublicSeoSnapshot();
    if (!isPublicSeoIndexPage(page, pages)) notFound();
    const ids = new Set(page.productIds);
    const variants = pages.filter(p => p.kind === "product" && p.productIds.some(id => ids.has(id)));
    const [offers,aliases] = await Promise.all([loadStableSeoOffersForProducts(page.productIds),loadPublicSeoAliases("family",page.path.split("/").pop()!)]);
    const current = offers.filter(o => o.state !== "expired");
    const history = offers.filter(o => o.state === "expired").slice(0, 20);
    const currency = new Intl.NumberFormat("cs-CZ", { style: "currency", currency: "CZK" });
    const name = page.title.replace(/ v akci$/, "");
    return <main className="mx-auto max-w-3xl p-6">
      <SeoStructuredData name={name} path={page.path} current={current} />
      <Link href="/nabidky" prefetch={false}>Katalog produktů</Link>
      <h1 className="my-4 text-2xl font-bold">{name} – ceny a nabídky</h1>
      {aliases.length > 0 && <p>Další názvy: {aliases.join(", ")}.</p>}
      {name === "Tatarská omáčka" && !aliases.some(a=>aliasKey(a)==="tatarka") && <p>Tatarská omáčka (tatarka) – přehled různých značek a balení.</p>}
      <p>Katalog nabídek Šetříku. Orientační letákové ceny a dostupnost ověřte u prodejce.</p>
      <h2 className="mt-6 text-xl font-semibold">Produkty a varianty</h2>
      <ul>{variants.map(p => <li key={p.path}><Link href={p.path} prefetch={false}>{p.title.replace(/ v akci$/, "")}</Link></li>)}</ul>
      <h2 className="mt-6 text-xl font-semibold">Aktuální a nadcházející nabídky</h2>
      {current.length === 0 ? <p>Momentálně nejsou k dispozici další platné nabídky.</p> :
        <ul className="my-4 grid gap-4 sm:grid-cols-2">{current.map(o => <li key={o.id} className="rounded-xl border p-4">
          <h3 className="font-semibold">{o.name}</h3>
          <p>{o.store} · {o.pack} · {o.state === "future" ? "Nadcházející nabídka" : "Aktuální nabídka"}</p>
          <p className="font-bold">{currency.format(o.price)}{o.loyalty ? " s věrnostní kartou" : ""}</p>
          <p>Platnost: {o.validFrom} – {o.validTo}</p>
        </li>)}</ul>}
      {history.length > 0 && <section className="my-6">
        <h2 className="text-xl font-semibold">Dřívější letákové ceny (již neplatí)</h2>
        <ul>{history.map(o => <li key={o.id}>{o.name} · {o.store} · {o.pack} · {currency.format(o.price)}{o.loyalty ? " s věrnostní kartou" : ""} · {o.validFrom} – {o.validTo}</li>)}</ul>
      </section>}
      <a className="my-4 inline-block font-semibold underline" href="/prihlaseni?registrace=1">Vytvořit účet v Šetříku a porovnávat ceny</a>
    </main>;
  }
  const offers = await loadSeoPageOffers(page);
  const pages = await loadPublicSeoSnapshot();
  const ids = new Set(page.productIds);
  const related = pages.filter(p => p.path !== page.path && p.productIds.some(id => ids.has(id))).slice(0, 20);
  const currency = new Intl.NumberFormat("cs-CZ", { style: "currency", currency: "CZK" });
  return <main className="mx-auto max-w-3xl p-6">
    <h1 className="text-2xl font-bold">{page.title}</h1>
    <p>Katalog nabídek Šetříku. Ceny a dostupnost ověřte u prodejce.</p>
    <h2 className="mt-6 text-xl font-semibold">Aktuální a nadcházející nabídky</h2>
    {offers.length === 0 ? <p>Momentálně nejsou k dispozici přiřazené aktuální nabídky.</p> :
      <ul className="my-4 grid gap-4 sm:grid-cols-2">
        {offers.map(o => <li key={o.id} className="rounded-xl border p-4">
          <h3 className="font-semibold">{o.name}</h3>
          <p>{o.store} · {o.pack} · {o.state === "future" ? "Nadcházející nabídka" : "Aktuální nabídka"}</p>
          <p className="font-bold">{currency.format(o.price)}{o.loyalty ? " s věrnostní kartou" : ""}</p>
          <p>Platnost: {o.validFrom} – {o.validTo}</p>
        </li>)}
      </ul>}
    {related.length > 0 && <nav aria-label="Související nabídky" className="my-6">
      <h2 className="text-xl font-semibold">Související nabídky</h2>
      <ul>{related.map(p => <li key={p.path}><Link href={p.path} prefetch={false}>{p.title}</Link></li>)}</ul>
    </nav>}
    <Link href="/nabidky" prefetch={false}>Přehled nabídek</Link>
  </main>;
}
