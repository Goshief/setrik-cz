export type HomeFallbackProduct = {
  name: string;
  category: string;
  query: string;
  image: string;
};

/**
 * Static navigation fallback for periods when the live offers feed is empty.
 * These cards never claim a store, price or active promotion; they only lead
 * users to the corresponding live search.
 */
export const HOME_FALLBACK_PRODUCTS: readonly HomeFallbackProduct[] = [
  {
    name: "Máslo",
    category: "Mléčné a chlazené",
    query: "máslo",
    image: "/product-types/butter.png",
  },
  {
    name: "Sýr",
    category: "Mléčné a chlazené",
    query: "sýr",
    image: "/product-types/cheese.png",
  },
  {
    name: "Čerstvé ovoce a zelenina",
    category: "Ovoce a zelenina",
    query: "ovoce zelenina",
    image: "/category-images/produce.webp",
  },
  {
    name: "Pečivo",
    category: "Pekárna a cukrárna",
    query: "pečivo",
    image: "/category-images/bakery.webp",
  },
  {
    name: "Maso a ryby",
    category: "Maso a ryby",
    query: "maso ryby",
    image: "/category-images/meat-fish.webp",
  },
  {
    name: "Uzeniny a lahůdky",
    category: "Uzeniny a lahůdky",
    query: "uzeniny",
    image: "/category-images/deli.webp",
  },
] as const;

export function fallbackSearchHref(product: HomeFallbackProduct): string {
  return `/hledani?q=${encodeURIComponent(product.query)}`;
}
