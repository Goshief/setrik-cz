import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { leafletFileApiPath } from "@/lib/activeLeaflet";
import { loadCatalogLeaflets } from "@/lib/loadCatalogLeaflets";

export const dynamic = "force-dynamic";
export const revalidate = 0;

type Props = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  const result = await loadCatalogLeaflets();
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
  const result = await loadCatalogLeaflets();
  const leaflet = result.leaflets.find((item) => item.id === id);
  if (!leaflet) notFound();

  const viewerHref = leaflet.hasStoredDocument || (leaflet.mimeKind === "pdf" && leaflet.sourceUrl)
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
          {viewerHref.startsWith("/api/letaky/") ? (
            <iframe
              title={`Leták ${leaflet.retailerName}`}
              src={`${viewerHref}#page=1&view=FitH`}
              style={{ width: "100%", minHeight: "78vh", border: "1px solid #e2e8f0", borderRadius: 14, background: "#f8fafc" }}
            />
          ) : (
            <div style={{ border: "1px solid #e2e8f0", borderRadius: 14, padding: 24, background: "#fff" }}>
              <p style={{ marginTop: 0 }}>Tento aktuální leták je zatím dostupný přes oficiální prohlížeč obchodu.</p>
              <a href={viewerHref} target="_blank" rel="noreferrer" style={{ fontWeight: 800 }}>Otevřít celý leták</a>
            </div>
          )}
          <p style={{ margin: 0, color: "#64748b", fontSize: ".91rem" }}>V letáku můžeš listovat a přibližovat stránky. Pokud prohlížeč PDF nevykreslí, <a href={viewerHref} target="_blank" rel="noreferrer" style={{ fontWeight: 800 }}>otevři leták samostatně</a>.</p>
        </section>
      ) : (
        <p>Celý dokument je dočasně nedostupný.</p>
      )}
    </main>
  );
}

