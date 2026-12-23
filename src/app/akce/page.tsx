import type { Metadata } from "next";
import {
  DEFAULT_AKCE_FILTERS,
  buildAkceProductCards,
} from "@/lib/akceOffersPage";
import { loadDemoAkceOffersPage } from "@/lib/akceLeafletOnly";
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
    "Vyhledávejte produkty a filtrujte letákové nabídky podle svých potřeb v testovacím katalogu Šetříku. Ceny nejsou ověřenými akcemi obchodů.",
  alternates: { canonical: "/akce" },
  openGraph: {
    type: "website",
    locale: "cs_CZ",
    url: "/akce",
    title: "Aktivní akce a nabídky | Šetřík",
    description:
      "Vyhledávejte produkty a filtrujte letákové nabídky podle svých potřeb v testovacím katalogu Šetříku. Ceny nejsou ověřenými akcemi obchodů.",
  },
};

export default async function AkcePage() {
  let initialResult: Awaited<ReturnType<typeof loadDemoAkceOffersPage>> | null =
    null;
  try {
    initialResult = await loadDemoAkceOffersPage(DEFAULT_AKCE_FILTERS);
  } catch (error) {
    console.error("[akce] demo offers load failed", error);
  }

  return (
    <div className={styles.page}>
      <header className={styles.hero}>
        <p className={styles.eyebrow}>TESTOVACÍ KATALOG</p>
        <h1>Všechny aktivní nabídky</h1>
        <p>
          Vyhledávejte a filtrujte pouze nabídky doložené aktuálním letákem.
          Běžné, e-shopové a testovací ceny se na této stránce nezobrazují.
        </p>
      </header>

      <AkceCatalogLive
        initialResult={initialResult}
        initialProductCardsByOfferId={
          initialResult ? buildAkceProductCards(initialResult) : {}
        }
      />

      <p className={styles.notice}>
        Ceny a dostupnost se mohou lišit podle prodejny. Podrobnosti ověřte v
        nabídce obchodu.
      </p>
    </div>
  );
}
