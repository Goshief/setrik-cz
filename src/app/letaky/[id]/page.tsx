import { cache } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { isLeafletDocumentId } from "@/lib/activeLeaflet";
import { loadActiveLeafletDetail } from "@/lib/loadActiveLeafletDetail";
import { todayYmdInPrague } from "@/lib/pragueDate";
import { LeafletDetailView } from "./LeafletDetailView";
import styles from "./page.module.css";

type PageProps = { params: Promise<{ id: string }> };
export const dynamic = "force-dynamic";
export const revalidate = 0;
const loadCachedLeaflet = cache((id: string, todayYmd: string) => loadActiveLeafletDetail(id, { todayYmd }));

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { id } = await params;
  if (!isLeafletDocumentId(id)) notFound();
  const result = await loadCachedLeaflet(id, todayYmdInPrague());
  if (result.kind !== "ok") return { title: { absolute: "Akční leták | Šetřík" }, robots: { index: false, follow: true } };
  const leaflet = result.leaflet;
  return {
    title: { absolute: `${leaflet.retailerName} – ${leaflet.title} | Šetřík` },
    description: `Celý aktuální leták ${leaflet.retailerName}, platný ${leaflet.validLabel}. Prohlížejte jednotlivé strany přímo na Šetříku.`,
    alternates: { canonical: leaflet.href },
    openGraph: { type: "article", title: `${leaflet.retailerName} – ${leaflet.title}`, description: `Platí ${leaflet.validLabel}.`, url: leaflet.href, images: leaflet.coverHref ? [{ url: leaflet.coverHref }] : undefined },
  };
}

function DetailStructuredData({ leaflet }: { leaflet: Awaited<ReturnType<typeof loadActiveLeafletDetail>> extends { kind: "ok"; leaflet: infer T } ? T : never }) {
  const site = (process.env.NEXT_PUBLIC_SITE_URL ?? "https://setrik.cz").replace(/\/$/, "");
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "DigitalDocument",
    name: `${leaflet.retailerName} – ${leaflet.title}`,
    url: `${site}${leaflet.href}`,
    datePublished: leaflet.validFrom,
    expires: leaflet.validTo,
    numberOfPages: leaflet.pageCount ?? undefined,
    image: leaflet.coverHref ? `${site}${leaflet.coverHref}` : undefined,
    provider: { "@type": "Organization", name: "Šetřík", url: site },
  };
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />;
}

export default async function LeafletDetailPage({ params }: PageProps) {
  const { id } = await params;
  if (!isLeafletDocumentId(id)) notFound();
  const result = await loadCachedLeaflet(id, todayYmdInPrague());
  if (result.kind === "not_found") notFound();
  if (result.kind === "unavailable") {
    return <main className={styles.page}><div className={styles.errorState} role="status"><h1>Leták teď nelze načíst</h1><p>Zkuste to prosím znovu. Katalog aktuálních letáků zůstává dostupný.</p><Link href="/letaky">Zpět na letáky</Link></div></main>;
  }
  return <><DetailStructuredData leaflet={result.leaflet}/><LeafletDetailView leaflet={result.leaflet}/></>;
}
