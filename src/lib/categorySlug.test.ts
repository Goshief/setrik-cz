import { describe, expect, it } from "vitest";
import { categorySlug, resolveCategoryFromSlug } from "./categorySlug";

describe("categorySlug", () => {
  it("creates stable Czech category slugs", () => {
    expect(categorySlug("Pekárna a cukrárna")).toBe("pekarna_a_cukrarna");
    expect(categorySlug("Ovoce & zelenina")).toBe("ovoce_a_zelenina");
  });

  it("resolves a slug against live category labels", () => {
    expect(
      resolveCategoryFromSlug(
        ["Pekárna a cukrárna", "Mléčné výrobky"],
        "pekarna_a_cukrarna",
      ),
    ).toBe("Pekárna a cukrárna");
  });
});
