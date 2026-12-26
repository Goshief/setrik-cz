import { publicCategoryPath, publicFamilyPath, publicProductPath, publicStoreFamilyPath, publicStoreProductPath, type PublicSeoIdentity } from "./publicSeoPaths";

export type ApprovedSeoProduct = {
  productId?: string;
  product: PublicSeoIdentity;
  family: PublicSeoIdentity;
  category: PublicSeoIdentity;
  stores: readonly PublicSeoIdentity[];
};

export type SeoPage = {
  path: string;
  title: string;
  productIds: string[];
  storeSlug?: string;
  kind: "category" | "family" | "product" | "store-family" | "store-product";
};

export function buildPublicSeoPageIndex(products: readonly ApprovedSeoProduct[]): SeoPage[] {
  const pages = new Map<string, SeoPage>();
  function add(page: Omit<SeoPage, "productIds">, productId?: string) {
    const previous = pages.get(page.path);
    if (previous && (previous.kind !== page.kind || previous.title !== page.title)) {
      throw new Error("Conflicting SEO page identity: " + page.path);
    }
    pages.set(page.path, { ...page, productIds: [...new Set([...(previous?.productIds ?? []), ...(productId ? [productId] : [])])].sort() });
  }
  for (const { productId, product, family, category, stores } of products) {
    add({ path: publicCategoryPath(category), title: category.name + " v akci", kind: "category" }, productId);
    add({ path: publicFamilyPath(family), title: family.name + " v akci", kind: "family" }, productId);
    add({ path: publicProductPath(product), title: product.name + " v akci", kind: "product" }, productId);
    for (const store of stores) {
      add({ path: publicStoreFamilyPath(store, family), title: family.name + " v akci – " + store.name, kind: "store-family", storeSlug: store.slug }, productId);
      add({ path: publicStoreProductPath(store, product), title: product.name + " v akci – " + store.name, kind: "store-product", storeSlug: store.slug }, productId);
    }
  }
  return [...pages.values()].sort((a, b) => a.path.localeCompare(b.path));
}

/** Only canonical products and real, distinct generic families are indexable. */
export function isPublicSeoIndexPage(page: SeoPage, pages: readonly SeoPage[]): boolean {
  if (page.kind === "product") return page.productIds.length === 1;
  if (page.kind !== "family" || !page.productIds.length) return false;
  const slug = page.path.split("/").pop();
  const ids = new Set(page.productIds);
  return pages.some(p => p.kind === "product" && p.productIds.some(id => ids.has(id)) && p.path.split("/").pop() !== slug);
}
