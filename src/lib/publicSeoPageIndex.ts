import { publicCategoryPath, publicFamilyPath, publicProductPath, publicStoreFamilyPath, publicStoreProductPath, type PublicSeoIdentity } from "./publicSeoPaths";

export type ApprovedSeoProduct = {
  product: PublicSeoIdentity;
  family: PublicSeoIdentity;
  category: PublicSeoIdentity;
  stores: readonly PublicSeoIdentity[];
};

export type SeoPage = {
  path: string;
  title: string;
  kind: "category" | "family" | "product" | "store-family" | "store-product";
};

export function buildPublicSeoPageIndex(products: readonly ApprovedSeoProduct[]): SeoPage[] {
  const pages = new Map<string, SeoPage>();
  function add(page: SeoPage) {
    const previous = pages.get(page.path);
    if (previous && (previous.kind !== page.kind || previous.title !== page.title)) {
      throw new Error("Conflicting SEO page identity: " + page.path);
    }
    pages.set(page.path, page);
  }
  for (const { product, family, category, stores } of products) {
    add({ path: publicCategoryPath(category), title: category.name + " v akci", kind: "category" });
    add({ path: publicFamilyPath(family), title: family.name + " v akci", kind: "family" });
    add({ path: publicProductPath(product), title: product.name + " v akci", kind: "product" });
    for (const store of stores) {
      add({ path: publicStoreFamilyPath(store, family), title: family.name + " v akci – " + store.name, kind: "store-family" });
      add({ path: publicStoreProductPath(store, product), title: product.name + " v akci – " + store.name, kind: "store-product" });
    }
  }
  return [...pages.values()].sort((a, b) => a.path.localeCompare(b.path));
}
