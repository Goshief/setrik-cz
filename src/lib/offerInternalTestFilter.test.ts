import { describe, expect, it } from "vitest";
import {
  filterOffersForPublicSearch,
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

  it("neskryje běžný název", () => {
    expect(
      isOfferHiddenFromPublicSearch({
        extracted_name: "Máslo 250 g",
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
      { extracted_name: "Normální", id: 2 },
    ]);
    expect(out).toHaveLength(1);
    expect(out[0]?.id).toBe(2);
  });
});
