import type { Metadata } from "next";
import Link from "next/link";
import { loadAkceOffersPage, type AkceFilters } from "@/lib/akceOffersPage";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Obchody v aktuálních nabídkách | Šetřík",
  description: "Řetězce, pro které má Šetřík právě publikovatelné aktivní nabídky.",
  alternates: { canonical: "/obchody" },
};

const EMPTY_FILTERS: AkceFilters = {
  q: "",
  store: "",
  category: "",
  validity: "",
  promo: "",
  loyaltyOnly: false,
  minPrice: null,
  maxPrice: null,
  sort: "store_asc",
  page: 1,
};

async function loadStoreFacets() {
  try {
    return await loadAkceOffersPage(EMPTY_FILTERS);
  } catch (error) {
    console.error("[obchody] store facets load failed", error);
    return null;
  }
}

export default async function ObchodyPage() {
  const result = await loadStoreFacets();

  if (!result) {
    return (
      <main style={{ maxWidth: 760, margin: "0 auto", padding: "48px 16px" }}>
        <h1>Obchody teď nelze načíst</h1>
        <p>Zkuste to prosím znovu. Nabídky můžete dál otevřít na stránce Akce.</p>
        <Link href="/akce">Přejít na Akce</Link>
      </main>
    );
  }

  return (
    <main style={{ maxWidth: 1180, margin: "0 auto", padding: "32px 16px 64px" }}>
      <header style={{ marginBottom: 28 }}>
        <p style={{ margin: 0, opacity: 0.65 }}>Aktuální veřejná data</p>
        <h1 style={{ margin: "6px 0 10px" }}>Obchody v nabídkách Šetříku</h1>
        <p>Ukazujeme pouze řetězce, které mají právě publikovatelnou aktivní nabídku.</p>
      </header>
      {result.facets.stores.length ? (
        <section aria-label="Obchody" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))", gap: 14 }}>
          {result.facets.stores.map((store) => (
            <article
              key={store.value}
              style={{ padding: 18, border: "1px solid rgba(0,0,0,.12)", borderRadius: 16 }}
            >
              <strong>{store.label}</strong>
              <span style={{ display: "block", marginTop: 6, opacity: 0.65 }}>
                Pobočky, vzdálenost a nabídky
              </span>
              <div style={{ display: "flex", gap: 12, flexWrap: "wrap", marginTop: 12 }}>
                <Link href={`/obchody/${encodeURIComponent(store.value)}`}>
                  Detail řetězce →
                </Link>
                <Link href={`/akce?store=${encodeURIComponent(store.value)}`}>
                  Všechny nabídky
                </Link>
              </div>
            </article>
          ))}
        </section>
      ) : (
        <p>Teď nemáme žádný řetězec s publikovatelnou aktivní nabídkou.</p>
      )}
    </main>
  );
}
