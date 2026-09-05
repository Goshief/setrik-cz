import type { Metadata } from "next";
import { Suspense } from "react";
import type { ActiveLeaflet } from "@/lib/activeLeaflet";
import { loadActiveLeaflets } from "@/lib/loadActiveLeaflets";
import { LetakyCatalogClient } from "./LetakyCatalogClient";
import styles from "./letaky.module.css";

export const revalidate = 900;

export const metadata: Metadata = {
  title: "Aktuální akční letáky obchodů | Šetřík",
  description: "Prohlédněte si celé aktuální akční letáky Lidl, Kaufland, Billa, Penny, Albert, Tesco, Globus a dalších obchodů přímo na Šetříku.",
  alternates: { canonical: "/letaky" },
  openGraph: {
    type: "website",
    title: "Aktuální akční letáky | Šetřík",
    description: "Celé aktuální letáky obchodů na jednom místě.",
    url: "/letaky",
  },
};

function LoadingFallback() {
  return (
    <main className={styles.page}>
      <header className={styles.hero}>
        <p className={styles.eyebrow}>Aktuální veřejné letáky</p>
        <h1>Akční letáky</h1>
        <p className={styles.lead}>Načítáme aktuální letáky…</p>
      </header>
    </main>
  );
}

function CatalogStructuredData({ leaflets }: { leaflets: ActiveLeaflet[] }) {
  const site = (process.env.NEXT_PUBLIC_SITE_URL ?? "https://setrik.cz").replace(/\/$/, "");
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: "Aktuální akční letáky",
    url: `${site}/letaky`,
    mainEntity: {
      "@type": "ItemList",
      numberOfItems: leaflets.length,
      itemListElement: leaflets.slice(0, 50).map((leaflet, index) => ({
        "@type": "ListItem",
        position: index + 1,
        url: `${site}${leaflet.href}`,
        name: `${leaflet.retailerName} – ${leaflet.title}`,
      })),
    },
  };
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />;
}

export default async function LetakyPage() {
  let initialLeaflets: ActiveLeaflet[] = [];
  let initialUnavailable = false;
  try {
    const loaded = await loadActiveLeaflets();
    initialLeaflets = loaded.leaflets;
    initialUnavailable = loaded.unavailable;
  } catch (error) {
    console.error("[letaky] initial catalog load failed", error);
    initialUnavailable = true;
  }

  return (
    <>
      <CatalogStructuredData leaflets={initialLeaflets} />
      <Suspense fallback={<LoadingFallback />}>
        <LetakyCatalogClient initialLeaflets={initialLeaflets} initialUnavailable={initialUnavailable} />
      </Suspense>
    </>
  );
}
