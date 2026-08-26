import { describe, expect, it } from "vitest";
import type { OfferRow } from "@/lib/offerDisplay";
import {
  classifyOfferMatch,
  offerMatchesPolicy,
  type OfferMatchPolicy,
} from "@/lib/offerMatchPolicy";

function offer(id: string, overrides: Partial<OfferRow> = {}): OfferRow {
  return {
    id,
    store_id: "albert",
    extracted_name: "Madeta Jihočeské máslo 250 g",
    normalized_name: "madeta jihoceske maslo",
    product_family_key: "madeta|jihoceske maslo",
    comparable_group_key: "maslo|g",
    brand: "Madeta",
    category: "Mléčné a chlazené",
    pack_unit: "g",
    pack_unit_qty: 250,
    unit_base: "g",
    unit_base_qty: 250,
    price_total: 49.9,
    unit_price_value: 199.6,
    unit_price_unit: "CZK/kg",
    valid_from: "2026-08-01",
    valid_to: "2026-08-31",
    review_status: "published",
    review_reason: null,
    ...overrides,
  };
}

const comparable: OfferMatchPolicy = {
  mode: "comparable",
  allowDifferentBrand: false,
  allowDifferentPackage: false,
};

const flexible: OfferMatchPolicy = {
  mode: "substitute",
  allowDifferentBrand: true,
  allowDifferentPackage: true,
};

describe("offer match policy", () => {
  it("odliší stejnou nabídku a přesnou shodu", () => {
    const reference = offer("1");
    expect(classifyOfferMatch(reference, reference, comparable)).toBe(
      "same-offer",
    );
    expect(
      classifyOfferMatch(
        reference,
        offer("2", { store_id: "lidl" }),
        comparable,
      ),
    ).toBe("exact");
  });

  it("pravidlo Pouze Madeta nepustí privátní značku", () => {
    const reference = offer("1");
    const privateLabel = offer("2", {
      brand: "Pilos",
      extracted_name: "Pilos máslo 250 g",
      normalized_name: "pilos maslo",
      product_family_key: "pilos|maslo",
      store_id: "lidl",
    });

    expect(offerMatchesPolicy(reference, privateLabel, comparable)).toBe(false);
    expect(
      offerMatchesPolicy(reference, privateLabel, {
        ...flexible,
        allowDifferentBrand: false,
      }),
    ).toBe(false);
  });

  it("povolí jinou značku jen jako explicitní substituci", () => {
    const reference = offer("1");
    const privateLabel = offer("2", {
      brand: "Pilos",
      extracted_name: "Pilos máslo 250 g",
      normalized_name: "pilos maslo",
      product_family_key: "pilos|maslo",
    });

    expect(classifyOfferMatch(reference, privateLabel, flexible)).toBe(
      "substitute",
    );
  });

  it("jiné balení vyžaduje výslovné povolení", () => {
    const reference = offer("1");
    const largerPack = offer("2", {
      brand: "Pilos",
      product_family_key: "pilos|maslo",
      pack_unit_qty: 500,
      unit_base_qty: 500,
    });

    expect(
      offerMatchesPolicy(reference, largerPack, {
        ...flexible,
        allowDifferentPackage: false,
      }),
    ).toBe(false);
    expect(offerMatchesPolicy(reference, largerPack, flexible)).toBe(true);
  });

  it("nespojí shodný group key přes jinou kategorii", () => {
    expect(
      offerMatchesPolicy(
        offer("1"),
        offer("2", {
          brand: "Pilos",
          product_family_key: "pilos|maslo",
          category: "Drogerie",
        }),
        flexible,
      ),
    ).toBe(false);
  });

  it("nespojí hmotnost s objemem ani při shodném group key", () => {
    expect(
      offerMatchesPolicy(
        offer("1"),
        offer("2", {
          brand: "Pilos",
          product_family_key: "pilos|maslo",
          pack_unit: "l",
          pack_unit_qty: 0.25,
          unit_base: "ml",
          unit_base_qty: 250,
        }),
        flexible,
      ),
    ).toBe(false);
  });

  it("bez explicitního comparable group key nevyrábí substituci", () => {
    expect(
      offerMatchesPolicy(
        offer("1", { comparable_group_key: null }),
        offer("2", {
          brand: "Pilos",
          product_family_key: "pilos|maslo",
          comparable_group_key: null,
        }),
        flexible,
      ),
    ).toBe(false);
  });
});
