import type { Metadata } from "next";
import { LetakyCatalogLive } from "./LetakyCatalogLive";
import { LetakyErrorState } from "./LetakyPageStates";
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
  let initialLeaflets: Awaited<ReturnType<typeof loadActiveLeaflets>> | null =
    null;
  try {
    initialLeaflets = await loadActiveLeaflets();
  } catch (error) {
    console.error("[letaky] catalog load failed", error);
  }

  if (!initialLeaflets || initialLeaflets.kind === "unavailable") {
    return <LetakyErrorState />;
  }

  return <LetakyCatalogLive initialLeaflets={initialLeaflets.leaflets} />;
}
