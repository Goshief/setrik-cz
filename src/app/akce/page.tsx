import type { Metadata } from "next";
import Link from "next/link";
import {
  DEFAULT_AKCE_FILTERS,
  buildAkceProductCards,
} from "@/lib/akceOffersPage";
import { loadLeafletAkceOffersPage } from "@/lib/akceLeafletOnly";
import { AkceCatalogLive } from "./AkceCatalogLive";
import styles from "./page.module.css";

/**
 * Cloudflare Workers Free has a 10 ms CPU limit that OpenNext SSR exceeds on
 * cold starts. `/akce` is prerendered and published to Static Assets so the
 * first document after deploy is not a 1102. Live filters hydrate from
 * `/api/akce/offers`.
 */
export const dynamic = "force-static";

export const metadata: Metadata = {
  title: { absolute: "Aktivní akce a nabídky | Šetřík" },
  description:
    "Přehled aktivních veřejných letákových nabídek s vyhledáváním, filtry a bezpečným cenovým srovnáním.",
  alternates: { canonical: "/akce" },
  openGraph: {
    type: "website",
    locale: "cs_CZ",
    url: "/akce",
    title: "Aktivní akce a nabídky | Šetřík",
    description:
      "Přehled aktivních veřejných letákových nabídek s vyhledáváním a filtry.",
  },
};

export default async function AkcePage() {
  let initialResult: Awaited<ReturnType<typeof loadLeafletAkceOffersPage>> | null =
    null;
  try {
    initialResult = await loadLeafletAkceOffersPage(DEFAULT_AKCE_FILTERS);
  } catch (error) {
    console.error("[akce] active leaflet offers load failed", error);
  }

  return (
    <div className={styles.page}>
      <header className={styles.hero}>
        <p className={styles.eyebrow}>LETÁKOVÁ AKCE</p>
        <h1>Všechny aktivní nabídky</h1>
        <p>
          Vyhledávejte a filtrujte pouze nabídky doložené aktuálním letákem.
          Běžné, e-shopové a testovací ceny se na této stránce nezobrazují.
        </p>
      </header>

      {initialResult ? (
        <AkceCatalogLive
          initialResult={initialResult}
          initialProductCardsByOfferId={buildAkceProductCards(initialResult)}
        />
      ) : (
        <section
          className={styles.error}
          role="alert"
          data-testid="akce-error-state"
        >
          <h2>Nabídky se nepodařilo načíst</h2>
          <p>Zkuste stránku načíst znovu. Chyba není prezentována jako prázdný seznam.</p>
          <Link href="/akce">Zkusit znovu</Link>
        </section>
      )}

      <p className={styles.notice}>
        Ceny a dostupnost se mohou lišit podle prodejny. Podrobnosti ověřte v
        nabídce obchodu.
      </p>
    </div>
  );
}
