import { describe, expect, it } from "vitest";
import { prepareSeoCandidate } from "./publicSeoPreparation";
describe("SEO candidate preparation", () => {
  it("preserves supplied category and does not invent packaging", () => {
    const row = prepareSeoCandidate({ id: "1", name: "Losos · max. 5 balení", category: "Ryby" });
    expect(row.name).toBe("Losos");
    expect(row.category).toBe("Ryby");
    expect(row.quantity).toBeNull();
    expect(row.approved).toBe(false);
  });
  it("infers a missing category without approving a match", () => {
    const row = prepareSeoCandidate({ id: "2", name: "Máslo", quantity: 250, unit: "g", productKey: "maslo-250" });
    expect(row.category).toBe("Mléčné výrobky");
    expect(row.review).toBe("match");
    expect(row.approved).toBe(false);
  });
  it("does not classify unsalted nuts as salted snacks", () => {
    expect(prepareSeoCandidate({ id: "3", name: "Kešu nesolené" }).category).toBe("Potraviny");
  });
});
