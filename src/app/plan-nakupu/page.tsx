import type { Metadata } from "next";
import { LegalNotice } from "@/components/LegalNotice";
import { fetchOffersForUserFeed } from "@/lib/fetchOffersUserFeed";
import type { OfferRow } from "@/lib/offerDisplay";
import { isSupabaseConfigured } from "@/lib/supabaseClient";
import { PlanNakupuClient } from "./PlanNakupuClient";
import styles from "./plan-nakupu.module.css";

const PATH = "/plan-nakupu";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Plán nákupu | Šetřík",
  description:
    "Porovnání doložených variant nákupu podle položek v nákupním seznamu a aktuálně dostupných nabídek.",
  alternates: { canonical: PATH },
  openGraph: {
    title: "Plán nákupu | Šetřík",
    description:
      "Zjisti, které položky lze nakoupit dnes, později nebo rozdělit mezi obchody.",
    type: "website",
    locale: "cs_CZ",
    url: PATH,
  },
};

export default async function PlanNakupuPage() {
  let offers: OfferRow[] = [];

  if (isSupabaseConfigured()) {
    try {
      const bundle = await fetchOffersForUserFeed(
        undefined,
        undefined,
        undefined,
        "date_desc",
        "",
        2000,
      );
      offers = bundle.offers;
    } catch (error) {
      console.error("[plan-nakupu] offers load failed", error);
    }
  }

  return (
    <div className={styles.page}>
      <PlanNakupuClient offers={offers} />
      <LegalNotice className={styles.legalNotice} />
    </div>
  );
}
