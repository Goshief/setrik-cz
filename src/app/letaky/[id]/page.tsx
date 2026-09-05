import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { isLeafletDocumentId, leafletFileApiPath } from "@/lib/activeLeaflet";
import { loadActiveLeafletDetail } from "@/lib/loadActiveLeafletDetail";
import styles from "./page.module.css";

type Props = { params: Promise<{ id: string }> };
export const dynamic = "force-dynamic";
export const revalidate = 0;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  if (!isLeafletDocumentId(id)) return { title: "Akční leták | Šetřík", robots: { index: false, follow: true } };
  const result = await loadActiveLeafletDetail(id);
  if (result.kind !== "ok") return { title: "Akční leták | Šetřík", robots: { index: false, follow: true } };
  return {
    title: `${result.leaflet.retailerName} – ${result.leaflet.title} | Šetřík`,
    description: `Celý aktuální leták ${result.leaflet.retailerName}, platný ${result.leaflet.validLabel}.`,
    alternates: { canonical: result.leaflet.href },
  };
}

export default async function LeafletDetailPage({ params }: Props) {
  const { id } = await params;
  if (!isLeafletDocumentId(id)) notFound();
  const result = await loadActiveLeafletDetail(id);
  if (result.kind === "not_found") notFound();
  if (result.kind === "unavailable") {
    return <main className={styles.page}><h1>Leták teď nelze načíst</h1><p>Aktuální dokument je dočasně nedostupný.</p><Link href="/letaky">Zpět na letáky</Link></main>;
  }
  const leaflet = result.leaflet;
  const fileHref = leafletFileApiPath(leaflet.id);
  return (
    <main className={styles.page}>
      <nav className={styles.breadcrumb} aria-label="Drobečková navigace"><Link href="/letaky">Letáky</Link><span>/</span><span>{leaflet.retailerName}</span></nav>
      <header className={styles.header}>
        <p className={styles.retailer}>{leaflet.retailerName}</p>
        <h1>{leaflet.title}</h1>
        <p>Platí {leaflet.validLabel}{leaflet.pageCount ? ` · ${leaflet.pageCount} stran` : ""}</p>
      </header>
      <section className={styles.viewer} aria-labelledby="leaflet-viewer-heading">
        <h2 id="leaflet-viewer-heading">Celý aktuální leták</h2>
        {leaflet.hasStoredDocument ? (
          <iframe className={styles.frame} src={fileHref} title={`Celý leták ${leaflet.retailerName} – ${leaflet.title}`} />
        ) : (
          <div className={styles.state}><p>Celý soubor letáku zatím není uložený v Šetříku.</p>{leaflet.sourceUrl ? <a href={leaflet.sourceUrl} target="_blank" rel="noreferrer">Otevřít zdroj letáku</a> : null}</div>
        )}
      </section>
    </main>
  );
}
