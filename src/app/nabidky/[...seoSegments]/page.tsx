import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Link from "next/link";
import { loadSeoPageOffers } from "@/lib/publicSeoCatalog";
import { loadPublicSeoSnapshot } from "@/lib/publicSeoSnapshot";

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
  // Preview only: no indexable page until real offer/history content is connected.
  return { title: page.title, alternates: { canonical: page.path }, robots: { index: false, follow: false } };
}

export default async function SeoPage({ params }: Props) {
  const page = await resolvePage(params);
  const offers = await loadSeoPageOffers(page);
  const pages = await loadPublicSeoSnapshot();
  const ids = new Set(page.productIds);
  const related = pages.filter(p => p.path !== page.path && p.productIds.some(id => ids.has(id))).slice(0, 20);
  const currency = new Intl.NumberFormat("cs-CZ", { style: "currency", currency: "CZK" });
  return <main className="mx-auto max-w-3xl p-6">
    <h1 className="text-2xl font-bold">{page.title}</h1>
    <p>Testovací katalog Šetříku. Ceny a dostupnost ověřte u prodejce.</p>
    <h2 className="mt-6 text-xl font-semibold">Aktuální nabídky</h2>
    {offers.length === 0 ? <p>Momentálně nejsou k dispozici přiřazené aktuální nabídky.</p> :
      <ul className="my-4 grid gap-4 sm:grid-cols-2">
        {offers.map(o => <li key={o.id} className="rounded-xl border p-4">
          <h3 className="font-semibold">{o.name}</h3>
          <p>{o.store} · {o.pack}</p>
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
