import { describe, expect, it } from "vitest";
import { publicCategoryPath, publicProductPath, publicStoreProductPath, seoSegment } from "./publicSeoPaths";

describe("durable public SEO paths", () => {
  const product = { slug: "maslo-madeta-250-g", name: "Máslo Madeta 250 g" };
  it("keeps product URLs unchanged when display names change", () => {
    expect(publicProductPath(product)).toBe(publicProductPath({ ...product, name: "Máslo Madeta v akci" }));
  });
  it("supports category and store paths", () => {
    expect(publicCategoryPath({ slug: "mlecne-vyrobky", name: "Mléčné výrobky" })).toBe("/nabidky/kategorie/mlecne-vyrobky");
    expect(publicStoreProductPath({ slug: "lidl", name: "Lidl" }, product)).toBe("/nabidky/obchody/lidl/maslo-madeta-250-g");
  });
  it("normalizes Czech labels", () => {
    expect(seoSegment("Kuřecí prsa")).toBe("kureci-prsa");
  });
  it("rejects path traversal and query strings", () => {
    for (const slug of ["../admin", "maslo?x=1", "", "a/b"]) {
      expect(() => publicProductPath({ ...product, slug })).toThrow();
    }
  });
});
