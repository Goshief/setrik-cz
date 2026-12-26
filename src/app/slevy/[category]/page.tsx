import type { Metadata } from "next";
import { toPublicOffers } from "@/lib/publicOfferApi";
import Link from "next/link";
import { notFound } from "next/navigation";
import { HomeOfferCarousel } from "@/app/HomeOfferCarousel";
import {
  PUBLIC_RETAIL_CATEGORIES,
  publicRetailCategoryById,
  publicRetailSubcategoryById,
} from "@/domain/offers/publicRetailTaxonomy";
import { loadPublicCategoryOffers } from "@/lib/publicCategoryOffers";
import { mapOfferRowToProductCard } from "@/lib/mapOfferToProductCard";
import { offerCardMapKey } from "@/lib/offerId";
import { todayYmdInPrague } from "@/lib/pragueDate";
import type { ProductCardData } from "@/components/prehled/types";

type PageProps = {
  params: Promise<{ category: string }>;
  searchParams: Promise<{ subcategory?: string | string[] }>;
};

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { category } = await params;
  const node = publicRetailCategoryById(category);
  if (!node) return {};
  return {
    title: `${node.label} v akci | Šetřík`,
    description: `Aktuální nabídky v kategorii ${node.label}. Porovnej ceny, jednotkové ceny a dostupné akce.`,
    alternates: { canonical: `/slevy/${node.id}` },
  };
}

export default async function SlevyCategoryPage({ params, searchParams }: PageProps) {
  const { category } = await params;
  const query = await searchParams;
  const node = publicRetailCategoryById(category);
  if (!node) notFound();

  const requestedSubcategory = Array.isArray(query.subcategory)
    ? query.subcategory[0]
    : query.subcategory;
  const subcategory = requestedSubcategory
    ? publicRetailSubcategoryById(node.id, requestedSubcategory)
    : null;
  if (requestedSubcategory && !subcategory) notFound();

  const todayYmd = todayYmdInPrague();
  const result = await loadPublicCategoryOffers(node.id, todayYmd, subcategory?.id);
  const cardsByOfferId: Record<string, ProductCardData> = {};
  for (let index = 0; index < result.offers.length; index++) {
    const offer = result.offers[index]!;
    cardsByOfferId[offerCardMapKey(offer)] = mapOfferRowToProductCard(
      offer,
      index,
      todayYmd,
    );
  }

  return (
    <main style={{ maxWidth: 1280, margin: "0 auto", padding: "24px 16px 64px" }}>
      <nav aria-label="Kategorie" style={{ marginBottom: 20 }}>
        <Link href="/slevy">Všechny kategorie</Link>
      </nav>
      <header style={{ marginBottom: 24 }}>
        <p style={{ margin: 0, opacity: 0.65 }}>Aktuální nabídky</p>
        <h1 style={{ margin: "6px 0 8px" }}>
          {node.label}{subcategory ? ` · ${subcategory.label}` : ""}
        </h1>
        <p style={{ margin: 0 }}>
          {result.offers.length} nabídek podle veřejné taxonomie Šetříku.
        </p>
      </header>

      <nav aria-label="Podkategorie" style={{ display: "flex", flexWrap: "wrap", gap: 10, marginBottom: 24 }}>
        <Link href={`/slevy/${node.id}`} aria-current={!subcategory ? "page" : undefined}>
          Vše
        </Link>
        {node.subcategories.map((item) => (
          <Link
            key={item.id}
            href={`/slevy/${node.id}?subcategory=${item.id}`}
            aria-current={subcategory?.id === item.id ? "page" : undefined}
          >
            {item.label}
          </Link>
        ))}
      </nav>

      {result.unavailable ? (
        <p role="status">Nabídky v této kategorii se teď nepodařilo načíst. Zkuste to znovu za chvíli.</p>
      ) : result.offers.length ? (
        <HomeOfferCarousel
          offers={toPublicOffers(result.offers, result.offers.length)}
          statusDateYmd={todayYmd}
          productCardsByOfferId={cardsByOfferId}
          maxCards={48}
          ariaLabel={`Nabídky: ${node.label}${subcategory ? ` – ${subcategory.label}` : ""}`}
        />
      ) : (
        <p>V této kategorii teď nemáme publikovatelnou aktivní nabídku.</p>
      )}

      <section style={{ marginTop: 40 }} aria-labelledby="other-categories">
        <h2 id="other-categories">Další kategorie</h2>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 10 }}>
          {PUBLIC_RETAIL_CATEGORIES.filter((item) => item.id !== node.id).map((item) => (
            <Link key={item.id} href={`/slevy/${item.id}`}>
              {item.label}
            </Link>
          ))}
        </div>
      </section>
    </main>
  );
}
