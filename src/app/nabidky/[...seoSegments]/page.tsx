import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Link from "next/link";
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
  return <main className="mx-auto max-w-3xl p-6">
    <h1 className="text-2xl font-bold">{page.title}</h1>
    <p>Produktový katalog se připravuje. Aktuální nabídky najdete v katalogu.</p>
    <Link href="/nabidky" prefetch={false}>Přehled nabídek</Link>
  </main>;
}
