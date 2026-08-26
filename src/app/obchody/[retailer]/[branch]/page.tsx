import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { BranchDistance } from "@/components/BranchDistance";
import { formatStoreDisplayName } from "@/lib/storeDisplayName";
import {
  formatBranchAddress,
  loadActiveStoreBranch,
} from "@/lib/storeDirectory";
import { loadAkceOffersPage, type AkceFilters } from "@/lib/akceOffersPage";

type PageProps = { params: Promise<{ retailer: string; branch: string }> };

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
  const { retailer, branch } = await params;
  const row = await loadActiveStoreBranch(retailer, branch).catch(() => null);
  if (!row) return {};
  const label = row.branch_name || formatStoreDisplayName(retailer);
  return {
    title: `${label} | Pobočka Šetřík`,
    description: `Adresa, vzdálenost a aktuální nabídky pobočky ${label}.`,
    alternates: { canonical: `/obchody/${encodeURIComponent(retailer)}/${encodeURIComponent(branch)}` },
  };
}

export default async function BranchPage({ params }: PageProps) {
  const { retailer, branch } = await params;
  const row = await loadActiveStoreBranch(retailer, branch).catch(() => null);
  if (!row) notFound();

  const retailerLabel = formatStoreDisplayName(retailer);
  const offersResult = await loadAkceOffersPage(filtersForStore(retailer)).catch(() => null);
  const title = row.branch_name || `${retailerLabel} ${row.city ?? ""}`.trim();

  return (
    <main style={{ maxWidth: 900, margin: "0 auto", padding: "32px 16px 64px" }}>
      <nav aria-label="Obchody" style={{ marginBottom: 18 }}>
        <Link href="/obchody">Obchody</Link> ·{" "}
        <Link href={`/obchody/${encodeURIComponent(retailer)}`}>{retailerLabel}</Link>
      </nav>
      <header style={{ marginBottom: 26 }}>
        <p style={{ margin: 0, opacity: 0.65 }}>Aktivní pobočka</p>
        <h1 style={{ margin: "6px 0 8px" }}>{title}</h1>
        <p style={{ margin: "0 0 6px" }}>{formatBranchAddress(row) || "Adresa není uvedena."}</p>
        <p style={{ margin: 0, color: "#4b5563" }}>
          <BranchDistance latitude={Number(row.latitude)} longitude={Number(row.longitude)} />
        </p>
      </header>

      <section aria-labelledby="area-heading">
        <h2 id="area-heading">Oblast pobočky</h2>
        <p>
          {row.city || "Město neuvedeno"}{row.postal_code ? ` · ${row.postal_code}` : ""}. Nabídky v plánu nákupu se řídí uloženým radiusem a povolenými řetězci.
        </p>
        <Link href="/poloha">Upravit nákupní oblast</Link>
      </section>

      <section aria-labelledby="offers-heading" style={{ marginTop: 32 }}>
        <h2 id="offers-heading">Aktuální nabídky {retailerLabel}</h2>
        {offersResult?.offers.length ? (
          <>
            <ul>
              {offersResult.offers.slice(0, 12).map((offer) => (
                <li key={String(offer.id)}>{offer.extracted_name || offer.normalized_name || "Nabídka"}</li>
              ))}
            </ul>
            <Link href={`/akce?store=${encodeURIComponent(retailer)}`}>Zobrazit všechny nabídky řetězce →</Link>
          </>
        ) : (
          <p>Pro tento řetězec teď nemáme publikovatelnou aktivní nabídku.</p>
        )}
      </section>
    </main>
  );
}
