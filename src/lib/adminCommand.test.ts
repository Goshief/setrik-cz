import { describe, expect, it } from "vitest";
import { parseAdminUserId, parseBranchPatch, parseDisabledBadgeTypes, promoRestorePatch, seoGapLabel } from "@/lib/adminCommand";

describe("admin command center", () => {
  it("accepts a store branch correction", () => {
    const result = parseBranchPatch({
      id: "12",
      branchName: "Lidl Praha",
      addressLine: "Hlavní 1",
      city: "Praha",
      phone: "+420 123 456 789",
      isActive: "true",
    });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.patch).toMatchObject({ id: 12, city: "Praha", isActive: true });
  });

  it("rejects a branch without a city", () => {
    expect(parseBranchPatch({
      id: 4,
      branchName: "Albert",
      addressLine: "",
      city: "",
      phone: "",
      isActive: false,
    }).ok).toBe(false);
  });

  it("accepts only a full account id", () => {
    expect(parseAdminUserId("550e8400-e29b-41d4-a716-446655440000").ok).toBe(true);
    expect(parseAdminUserId("admin@setrik.cz").ok).toBe(false);
  });

  it("keeps only known promo badge types", () => {
    expect(parseDisabledBadgeTypes(["price_based", "invented", "urgency_based", "price_based"])).toEqual([
      "price_based",
      "urgency_based",
    ]);
  });

  it("restores only the promo fields that were stored", () => {
    expect(promoRestorePatch({ ai_enabled: false })).toEqual({ ai_enabled: false });
    expect(promoRestorePatch({})).toBeNull();
  });

  it("describes a missing SEO description", () => {
    expect(seoGapLabel({
      contentKey: "home.hero",
      hasSeoTitle: true,
      hasSeoDescription: false,
      hasDraft: true,
    })).toBe("home.hero: chybí popis, nepublikovaný koncept.");
  });
});
