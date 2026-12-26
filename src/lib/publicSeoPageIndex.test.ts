import { describe, expect, it } from "vitest";
import { buildPublicSeoPageIndex, isPublicSeoIndexPage, type ApprovedSeoProduct } from "./publicSeoPageIndex";

const item: ApprovedSeoProduct = {
  product: { slug: "maslo-250-g", name: "Máslo 250 g" },
  family: { slug: "maslo", name: "Máslo" },
  category: { slug: "mlecne-vyrobky", name: "Mléčné výrobky" },
  stores: [{ slug: "lidl", name: "Lidl" }],
};
describe("public SEO page index", () => {
  it("generates all five levels", () => {
    expect(buildPublicSeoPageIndex([item])).toHaveLength(5);
  });
  it("deduplicates repeated imports", () => {
    expect(buildPublicSeoPageIndex([item, item])).toEqual(buildPublicSeoPageIndex([item]));
  });
  it("adds store pages without changing existing paths", () => {
    const before = buildPublicSeoPageIndex([item]).map(p => p.path);
    const after = buildPublicSeoPageIndex([{ ...item, stores: [...item.stores, { slug: "billa", name: "Billa" }] }]).map(p => p.path);
    expect(after).toHaveLength(7);
    expect(after).toEqual(expect.arrayContaining(before));
  });
  it("rejects conflicting names for the same path", () => {
    expect(() => buildPublicSeoPageIndex([item, { ...item, product: { ...item.product, name: "Jiný produkt" } }])).toThrow();
  });
});

it("indexes a distinct generic family but excludes product-name duplicate and store variants", () => {
  const product = { ...item, productId: "example" };
  const pages = buildPublicSeoPageIndex([product]);
  expect(pages.filter(p => isPublicSeoIndexPage(p, pages)).map(p => p.path)).toEqual([
    "/nabidky/produkty/maslo-250-g", "/nabidky/skupiny/maslo",
  ]);
  const same = buildPublicSeoPageIndex([{ ...product, family: product.product }]);
  expect(same.filter(p => isPublicSeoIndexPage(p, same)).map(p => p.path)).toEqual(["/nabidky/produkty/maslo-250-g"]);
});
