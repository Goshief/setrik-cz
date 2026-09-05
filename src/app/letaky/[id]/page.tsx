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

const loadCachedLeaflet = cache((id: string, todayYmd: string) =>
  loadActiveLeafletDetail(id, { todayYmd }),
);

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { id } = await params;
  if (!isLeafletDocumentId(id)) notFound();

  const result = await loadCachedLeaflet(id, todayYmdInPrague());
  if (result.kind !== "ok") {
    return {
      title: { absolute: "Akční leták | Šetřík" },
      robots: { index: false, follow: true },
    };
  }

  return {
    title: { absolute: `${result.leaflet.retailerName} – ${result.leaflet.title} | Šetřík` },
    description: `Aktuální leták ${result.leaflet.retailerName}, platný ${result.leaflet.validLabel}.`,
    alternates: { canonical: result.leaflet.href },
  };
}

export default async function LeafletDetailPage({ params }: PageProps) {
  const { id } = await params;
  if (!isLeafletDocumentId(id)) notFound();

  const result = await loadCachedLeaflet(id, todayYmdInPrague());
  if (result.kind === "not_found") notFound();

  if (result.kind === "unavailable") {
    return (
      <main className={styles.page}>
        <div className={styles.errorState} role="status">
          <h1>Leták teď nelze načíst</h1>
          <p>Zkuste to prosím znovu. Katalog aktuálních letáků zůstává dostupný.</p>
          <Link href="/letaky">Zpět na letáky</Link>
        </div>
      </main>
    );
  }

  return <LeafletDetailView leaflet={result.leaflet} />;
}
