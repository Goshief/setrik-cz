import { describe, expect, it } from "vitest";
import type { OfferRow } from "@/lib/offerDisplay";
import {
  buildOfferSlug,
  slugifySegment,
  buildProductSlug,
  offerDetailPath,
  parseOfferIdFromSlugParam,
  productDetailPath,
} from "@/lib/offerSlug";

function offer(overrides: Partial<OfferRow> = {}): OfferRow {
  return {
    id: "330",
    store_id: "albert",
    extracted_name: "Máslo 250 g",
    normalized_name: "maslo 250 g",
    price_total: 46.9,
    brand: "Albert",
    category: "Mléčné výrobky",
    pack_qty: 0.25,
    pack_unit_qty: 0.25,
    pack_unit: "kg",
    unit_price_value: 187.6,
    unit_price_unit: "CZK/kg",
    review_status: "published",
    review_reason: null,
    ...overrides,
  };
}

describe("canonical offer slug", () => {
  it("použije čistý název, lidské balení, obchod a přesné koncové ID", () => {
    const slug = buildOfferSlug(offer());
    expect(slug).toBe("maslo-250-g-albert-330");
    expect(offerDetailPath(slug)).toBe(
      "/nabidky/maslo-250-g-albert-330",
    );
  });

  it("zachová multipack a nevytvoří raw duplicitu", () => {
    expect(
      buildOfferSlug(
        offer({
          id: "553",
          extracted_name: "Nápoj 6 × 500 ml",
          pack_qty: 6,
          pack_unit_qty: 500,
          pack_unit: "ml",
          store_id: "kaufland",
        }),
      ),
    ).toBe("napoj-6-500-ml-kaufland-553");
  });

  it("stejný název v různých obchodech a řádcích nemá kolizi", () => {
    const albert = buildOfferSlug(offer({ id: "330", store_id: "albert" }));
    const lidl = buildOfferSlug(offer({ id: "31", store_id: "lidl" }));
    expect(albert).toBe("maslo-250-g-albert-330");
    expect(lidl).toBe("maslo-250-g-lidl-31");
    expect(parseOfferIdFromSlugParam(albert)).toBe("330");
    expect(parseOfferIdFromSlugParam(lidl)).toBe("31");
  });

  it.each([
    ["maslo-250-g-albert-330", "330"],
    ["stary-text-330", "330"],
    ["bez-id", null],
    ["330", null],
    ["nabidka-0", null],
    ["nabidka--1", null],
    ["nabidka-12x", null],
  ])("bezpečně parsuje %s", (slug, expected) => {
    expect(parseOfferIdFromSlugParam(slug)).toBe(expected);
  });
});

describe("canonical identity regressions for offers 107 and 307", () => {
  it("keeps the same product name as two identities keyed by offerId", () => {
    const kaufland = buildOfferSlug(
      offer({
        id: "107",
        extracted_name: "Banány 1 kg",
        normalized_name: "banany 1 kg",
        store_id: "kaufland",
        pack_qty: 1,
        pack_unit_qty: 1,
        pack_unit: "kg",
      }),
    );
    const albert = buildOfferSlug(
      offer({
        id: "307",
        extracted_name: "Banány 1 kg",
        normalized_name: "banany 1 kg",
        store_id: "albert",
        pack_qty: 1,
        pack_unit_qty: 1,
        pack_unit: "kg",
      }),
    );

    expect(offerDetailPath(kaufland)).toBe(
      "/nabidky/banany-1-kg-kaufland-107",
    );
    expect(offerDetailPath(albert)).toBe(
      "/nabidky/banany-1-kg-albert-307",
    );
    expect(parseOfferIdFromSlugParam(kaufland)).toBe("107");
    expect(parseOfferIdFromSlugParam(albert)).toBe("307");
    expect(parseOfferIdFromSlugParam("banany-1-kg-kaufland-307")).toBe("307");
  });
});


describe("canonical product slug", () => {
  it("vynechá obchod a vytvoří samostatnou produktovou URL", () => {
    const slug = buildProductSlug(offer());
    expect(slug).toBe("maslo-250-g-330");
    expect(productDetailPath(slug)).toBe("/produkt/maslo-250-g-330");
    expect(parseOfferIdFromSlugParam(slug)).toBe("330");
  });
});


describe("slug length boundaries", () => {
  it("removes a separator at the truncation boundary", () => {
    const segment = slugifySegment("a".repeat(95) + " b");
    expect(segment).toBe("a".repeat(95));
    expect(parseOfferIdFromSlugParam(segment + "-330")).toBe("330");
  });

  it("normalizes unsupported characters without creating separators", () => {
    expect(slugifySegment("🛒 !!!")).toBe("");
  });
});

 describe("promotional slug cleanup", () => {
  it("removes price basis and purchase limit from both routes", () => {
    const row = offer({id:"1024", store_id:"lidl", extracted_name:"Český čerstvý kapr půlky · cena za 100 g, max. 5 balení"});
    expect(buildOfferSlug(row)).toBe("cesky-cerstvy-kapr-pulky-lidl-1024");
    expect(buildProductSlug(row)).toBe("cesky-cerstvy-kapr-pulky-1024");
  });
  it("preserves MAX brand and removes quantity limits", () => {
    expect(buildOfferSlug(offer({extracted_name:"MAX'S WORLD Tyčinky pro psy"}))).toContain("max-s-world");
    expect(buildOfferSlug(offer({extracted_name:"Losos obecný · max. 5 balení na nákup"}))).not.toContain("max");
  });
  it("removes promotional free-item copy", () => {
    expect(buildProductSlug(offer({extracted_name:"Oplatky Kolonáda · 1+1 zdarma, 27,45 Kč/ks při koupi 2"}))).not.toContain("zdarma");
  });
});
