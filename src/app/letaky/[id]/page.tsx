import { readerPages } from "@/lib/readerPages";
import { resolvePageCount } from "@/lib/leafletReaderMode";
import { editionPages, reviewedPage } from "@/lib/reviewedLeafletPage";
import { BeansTaskMarker } from "@/components/BeansTaskMarker";
import { cache } from "react";
import { LeafletReader } from "@/components/LeafletReader";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { leafletFileApiPath } from "@/lib/activeLeaflet";
import { loadCatalogLeaflets } from "@/lib/loadActiveLeaflets";

export const dynamic = "force-dynamic";
export const revalidate = 0;

const loadDetailCatalog = cache(loadCatalogLeaflets);

type Props = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  const result = await loadDetailCatalog();
  const leaflet = result.leaflets.find((item) => item.id === id);
  if (!leaflet) return { title: "Leták | Šetřík" };
  return {
    title: `${leaflet.retailerName} – ${leaflet.title} | Šetřík`,
    description: `Aktuální leták ${leaflet.retailerName}, platnost ${leaflet.validLabel}.`,
    alternates: { canonical: `/letaky/${encodeURIComponent(leaflet.id)}` },
  };
}

export default async function LeafletDetailPage({ params }: Props) {
  const { id } = await params;
  const result = await loadDetailCatalog();
  const leaflet = result.leaflets.find((item) => item.id === id);
  if (!leaflet) notFound();

  const pages=editionPages(id);
  const images=["lidl","albert","kaufland","penny","billa"].includes(leaflet.retailerId)
    ? await readerPages(leaflet.id,leaflet.validTo,pages??leaflet.pageCount) : [];
  const viewerHref = images.length || pages || leaflet.hasStoredDocument || (leaflet.mimeKind === "pdf" && leaflet.sourceUrl)
    ? leafletFileApiPath(leaflet.id)
    : leaflet.sourceUrl;

  return (
    <main style={{ width: "min(1180px, calc(100% - 32px))", margin: "0 auto", padding: "24px 0 56px" }}>
      <p style={{ margin: "0 0 12px" }}><Link href="/letaky">← Všechny letáky</Link></p>
      <header style={{ display: "grid", gap: 6, marginBottom: 18 }}>
        <p style={{ margin: 0, fontWeight: 800, color: "#166534" }}>{leaflet.retailerName}</p>
        <h1 style={{ margin: 0 }}>{leaflet.title}</h1>
        <p style={{ margin: 0, color: "#64748b" }}>Platí {leaflet.validLabel}{leaflet.pageCount ? ` · ${leaflet.pageCount} stran` : ""}</p>
      </header>

      {viewerHref ? (
        <section aria-label={`Celý leták ${leaflet.retailerName}`} style={{ display: "grid", gap: 12 }}>
          <BeansTaskMarker task="leaflet_open" />
          <LeafletReader images={images} firstOffers={reviewedPage(leaflet.id, new Intl.DateTimeFormat("en-CA",{timeZone:"Europe/Prague"}).format(new Date()))} key={id} imagePages={resolvePageCount(images.length,pages,leaflet.pageCount)} id={leaflet.id} coverHref={leaflet.coverHref} retailerName={leaflet.retailerName} viewerHref={viewerHref} />
        </section>
      ) : (
        <p>Celý dokument je dočasně nedostupný.</p>
      )}
    </main>
  );
}
