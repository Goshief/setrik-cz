import { describe, expect, it } from "vitest";
import {
  filterOffersForPublicSearch,
  isInternalTestStoreId,
  isOfferHiddenFromPublicSearch,
} from "./offerInternalTestFilter";

describe("isOfferHiddenFromPublicSearch", () => {
  it("skryje E2E názvy z Playwright seedů", () => {
    expect(
      isOfferHiddenFromPublicSearch({
        extracted_name: "E2E-A schváleno",
        notes: null,
      }),
    ).toBe(true);
    expect(
      isOfferHiddenFromPublicSearch({
        extracted_name: "E2E karanténa produkt",
        notes: null,
      }),
    ).toBe(true);
  });

  it("skryje běžně pojmenovaný produkt z testovacího obchodu", () => {
    expect(
      isOfferHiddenFromPublicSearch({
        extracted_name: "Nutella",
        store_id: "test-store-1",
      }),
    ).toBe(true);
    expect(
      isOfferHiddenFromPublicSearch({
        extracted_name: "Máslo 250 g",
        store_id: "e2e-bod36-store-1778404345036",
      }),
    ).toBe(true);
  });

  it("rozpozná jen interní prefixy store_id", () => {
    expect(isInternalTestStoreId("test-store-1")).toBe(true);
    expect(isInternalTestStoreId("e2e-bod36-store-1")).toBe(true);
    expect(isInternalTestStoreId("tesco")).toBe(false);
    expect(isInternalTestStoreId("albert")).toBe(false);
  });

  it("neskryje běžný název", () => {
    expect(
      isOfferHiddenFromPublicSearch({
        extracted_name: "Máslo 250 g",
        store_id: "lidl",
        notes: null,
      }),
    ).toBe(false);
  });

  it("skryje podle poznámky z dashboard E2E", () => {
    expect(
      isOfferHiddenFromPublicSearch({
        extracted_name: "Jogurt",
        notes: "e2e-dashboard-integrity",
      }),
    ).toBe(true);
  });

  it("filterOffersForPublicSearch odfiltruje řádky", () => {
    const out = filterOffersForPublicSearch([
      { extracted_name: "E2E-X", id: 1 },
      { extracted_name: "Nutella", store_id: "test-store-1", id: 2 },
      { extracted_name: "Normální", store_id: "lidl", id: 3 },
    ]);
    expect(out).toHaveLength(1);
    expect(out[0]?.id).toBe(3);
  });
});
