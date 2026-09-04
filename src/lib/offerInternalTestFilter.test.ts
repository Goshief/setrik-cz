import { describe, expect, it } from "vitest";
import {
  filterPublicOffers,
  isInternalTestOffer,
  isInternalTestStoreId,
} from "./offerInternalTestFilter";

describe("isInternalTestOffer", () => {
  it("skryje E2E názvy z Playwright seedů", () => {
    expect(isInternalTestOffer({ extracted_name: "E2E-A schváleno", notes: null })).toBe(true);
    expect(isInternalTestOffer({ extracted_name: "E2E karanténa produkt", notes: null })).toBe(true);
  });

  it("skryje běžně pojmenovaný produkt z testovacího obchodu", () => {
    expect(isInternalTestOffer({ extracted_name: "Nutella", store_id: "test-store-1" })).toBe(true);
    expect(isInternalTestOffer({ extracted_name: "Nutella", store_id: "Test Store" })).toBe(true);
    expect(isInternalTestOffer({ extracted_name: "Máslo 250 g", store_id: "e2e-bod36-store-1778404345036" })).toBe(true);
  });

  it("rozpozná jen interní prefixy store_id včetně lidského zápisu", () => {
    expect(isInternalTestStoreId("test-store-1")).toBe(true);
    expect(isInternalTestStoreId("test-store")).toBe(true);
    expect(isInternalTestStoreId("Test Store")).toBe(true);
    expect(isInternalTestStoreId("e2e-bod36-store-1")).toBe(true);
    expect(isInternalTestStoreId("tesco")).toBe(false);
    expect(isInternalTestStoreId("albert")).toBe(false);
  });

  it("skryje interní marker v notes i při běžném názvu a obchodu", () => {
    expect(
      isInternalTestOffer({
        extracted_name: "Jogurt",
        store_id: "albert",
        notes: "setrik_internal_test",
      }),
    ).toBe(true);
  });

  it("neskryje běžnou veřejnou nabídku", () => {
    expect(
      isInternalTestOffer({
        extracted_name: "Máslo 250 g",
        store_id: "lidl",
        notes: null,
      }),
    ).toBe(false);
  });

  it("filterPublicOffers odfiltruje všechny interní varianty", () => {
    const out = filterPublicOffers([
      { extracted_name: "E2E-X", id: 1 },
      { extracted_name: "Nutella", store_id: "test-store-1", id: 2 },
      { extracted_name: "Nutella", store_id: "Test Store", id: 5 },
      { extracted_name: "Jogurt", store_id: "albert", notes: "e2e-dashboard-integrity", id: 3 },
      { extracted_name: "Normální", store_id: "lidl", id: 4 },
    ]);
    expect(out).toHaveLength(1);
    expect(out[0]?.id).toBe(4);
  });
});
