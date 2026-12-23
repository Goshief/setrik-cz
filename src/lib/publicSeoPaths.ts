import { slugifySegment } from "@/lib/offerSlug";

export type PublicSeoIdentity = {
  slug: string;
  name: string;
};

const validSegment = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export function seoSegment(name: string): string {
  return slugifySegment(name).replace(/-+$/, "");
}

function segment(value: string): string {
  if (!validSegment.test(value)) throw new Error("Invalid SEO identity slug");
  return value;
}

// Slugs are persisted identities, not regenerated from changing leaflet text.
export function publicCategoryPath(category: PublicSeoIdentity): string {
  return "/nabidky/kategorie/" + segment(category.slug);
}

export function publicProductPath(product: PublicSeoIdentity): string {
  return "/nabidky/produkty/" + segment(product.slug);
}

export function publicStoreProductPath(store: PublicSeoIdentity, product: PublicSeoIdentity): string {
  return "/nabidky/obchody/" + segment(store.slug) + "/" + segment(product.slug);
}

export function publicFamilyPath(family: PublicSeoIdentity): string {
  return "/nabidky/skupiny/" + segment(family.slug);
}

export function publicStoreFamilyPath(store: PublicSeoIdentity, family: PublicSeoIdentity): string {
  return "/nabidky/obchody/" + segment(store.slug) + "/skupiny/" + segment(family.slug);
}
