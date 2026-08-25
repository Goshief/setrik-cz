import { notFound, redirect } from "next/navigation";
import { loadAkceOffersPage, type AkceFilters } from "@/lib/akceOffersPage";
import { resolveCategoryFromSlug } from "@/lib/categorySlug";

type PageProps = {
  params: Promise<{ category: string }>;
};

const BASE_FILTERS = {
  q: "",
  store: "",
  category: "",
  validity: "",
  promo: "",
  loyaltyOnly: false,
  minPrice: null,
  maxPrice: null,
  sort: "recommended",
  page: 1,
} satisfies AkceFilters;

export default async function SlevyCategoryPage({ params }: PageProps) {
  const { category: categorySlug } = await params;
  const result = await loadAkceOffersPage(BASE_FILTERS);
  const category = resolveCategoryFromSlug(result.facets.categories, categorySlug);

  if (!category) notFound();

  redirect(`/akce?category=${encodeURIComponent(category)}`);
}
