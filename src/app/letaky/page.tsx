import type { Metadata } from "next";
import { Suspense } from "react";
import { LetakyCatalogLive } from "./LetakyCatalogLive";
import { LetakyLoadingState } from "./LetakyPageStates";
import type { ActiveLeaflet } from "@/lib/activeLeaflet";
import { loadActiveLeaflets } from "@/lib/loadActiveLeaflets";

export const dynamic = "force-static";
export const revalidate = 900;

export const metadata: Metadata = {
  title: { absolute: "Aktuální akční letáky | Šetřík" },
  description:
    "Katalog aktuálně platných letáků obchodů. Celé dokumenty jsou oddělené od produktových nabídek.",
  alternates: { canonical: "/letaky" },
};

export default async function LetakyPage() {
  let initialLeaflets: ActiveLeaflet[] = [];
  try {
    const loaded = await loadActiveLeaflets();
    if (loaded.kind === "ok") initialLeaflets = loaded.leaflets;
  } catch (error) {
    console.error("[letaky] catalog load failed", error);
  }

  // Always hydrate from /api/letaky so a missing RPC or a newly imported
  // document does not stay baked into a static error/empty page.
  return (
    <Suspense fallback={<LetakyLoadingState />}>
      <LetakyCatalogLive initialLeaflets={initialLeaflets} />
    </Suspense>
  );
}
