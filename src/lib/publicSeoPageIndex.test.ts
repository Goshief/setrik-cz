import { describe, expect, it } from "vitest";
import { buildPublicSeoPageIndex, type ApprovedSeoProduct } from "./publicSeoPageIndex";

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
