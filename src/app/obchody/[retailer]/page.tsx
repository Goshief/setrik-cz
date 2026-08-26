import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { BranchDistance } from "@/components/BranchDistance";
import { formatStoreDisplayName } from "@/lib/storeDisplayName";
import {
  formatBranchAddress,
  loadActiveStoreBranches,
} from "@/lib/storeDirectory";
import { loadAkceOffersPage, type AkceFilters } from "@/lib/akceOffersPage";

type PageProps = { params: Promise<{ retailer: string }> };

function filtersForStore(store: string): AkceFilters {
  return {
    q: "",
    store,
    category: "",
    validity: "",
    promo: "",
    loyaltyOnly: false,
    minPrice: null,
    maxPrice: null,
    sort: "recommended",
    page: 1,
  };
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { retailer } = await params;
  const label = formatStoreDisplayName(retailer);
  return {
    title: `${label}: pobočky a aktuální nabídky | Šetřík`,
    description: `Aktivní pobočky řetězce ${label}, jejich adresy, vzdálenost a aktuální nabídky.`,
    alternates: { canonical: `/obchody/${encodeURIComponent(retailer)}` },
  };
}

export default async function RetailerPage({ params }: PageProps) {
  const { retailer } = await params;
  const label = formatStoreDisplayName(retailer);
  const [branches, offersResult] = await Promise.all([
    loadActiveStoreBranches(retailer),
    loadAkceOffersPage(filtersForStore(retailer)).catch(() => null),
  ]);

  if (!branches.length && (!offersResult || offersResult.total === 0)) notFound();

  return (
    <main style={{ maxWidth: 1100, margin: "0 auto", padding: "32px 16px 64px" }}>
      <nav aria-label="Obchody" style={{ marginBottom: 18 }}>
        <Link href="/obchody">Všechny obchody</Link>
      </nav>
      <header style={{ marginBottom: 28 }}>
        <p style={{ margin: 0, opacity: 0.65 }}>Řetězec</p>
        <h1 style={{ margin: "6px 0 8px" }}>{label}</h1>
        <p style={{ margin: 0 }}>
          {branches.length} aktivních poboček · {offersResult?.total ?? 0} publikovatelných aktivních nabídek
        </p>
      </header>

      <section aria-labelledby="branches-heading">
        <h2 id="branches-heading">Pobočky</h2>
        {branches.length ? (
          <div style={{ display: "grid", gap: 12 }}>
            {branches.map((branch) => (
              <article key={String(branch.id)} style={{ border: "1px solid #e5e7eb", borderRadius: 14, padding: 16 }}>
                <h3 style={{ margin: "0 0 6px" }}>{branch.branch_name || `${label} ${branch.city ?? ""}`.trim()}</h3>
                <p style={{ margin: "0 0 6px" }}>{formatBranchAddress(branch) || "Adresa není uvedena."}</p>
                <p style={{ margin: "0 0 10px", color: "#4b5563" }}>
                  <BranchDistance latitude={Number(branch.latitude)} longitude={Number(branch.longitude)} />
                </p>
                <Link href={`/obchody/${encodeURIComponent(retailer)}/${encodeURIComponent(String(branch.id))}`}>
                  Detail pobočky →
                </Link>
              </article>
            ))}
          </div>
        ) : (
          <p>Pro tento řetězec teď nemáme ověřenou aktivní pobočku.</p>
        )}
      </section>

      <section aria-labelledby="offers-heading" style={{ marginTop: 36 }}>
        <h2 id="offers-heading">Aktuální nabídky</h2>
        {offersResult?.offers.length ? (
          <>
            <ul>
              {offersResult.offers.slice(0, 12).map((offer) => (
                <li key={String(offer.id)}>{offer.extracted_name || offer.normalized_name || "Nabídka"}</li>
              ))}
            </ul>
            <Link href={`/akce?store=${encodeURIComponent(retailer)}`}>Zobrazit všechny nabídky {label} →</Link>
          </>
        ) : (
          <p>Pro tento řetězec teď nemáme publikovatelnou aktivní nabídku.</p>
        )}
      </section>
    </main>
  );
}
