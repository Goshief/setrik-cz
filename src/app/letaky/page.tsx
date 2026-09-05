import type { Metadata } from "next";
import { Suspense } from "react";
import type { ActiveLeaflet } from "@/lib/activeLeaflet";
import { loadActiveLeaflets } from "@/lib/loadActiveLeaflets";
import { LetakyCatalogClient } from "./LetakyCatalogClient";
import styles from "./letaky.module.css";

export const revalidate = 900;

export const metadata: Metadata = {
  title: "Aktuální akční letáky | Šetřík",
  description: "Aktuální celé letáky obchodů na jednom místě.",
  alternates: { canonical: "/letaky" },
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

export default async function LetakyPage() {
  let initialLeaflets: ActiveLeaflet[] = [];
  let initialUnavailable = false;

  try {
    const loaded = await loadActiveLeaflets();
    if (loaded.kind === "ok") {
      initialLeaflets = loaded.leaflets;
    } else {
      initialUnavailable = true;
    }
  } catch (error) {
    console.error("[letaky] initial catalog load failed", error);
    initialUnavailable = true;
  }

  return (
    <Suspense fallback={<LoadingFallback />}>
      <LetakyCatalogClient
        initialLeaflets={initialLeaflets}
        initialUnavailable={initialUnavailable}
      />
    </Suspense>
  );
}
