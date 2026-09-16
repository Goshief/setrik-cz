import { describe, expect, it } from "vitest";
import { classifyPilotScope } from "./pilotScope";
import {
  leafletCandidateToSourceItem,
  leafletFileChecksum,
  leafletImportKey,
  leafletPageOfferToSourceItem,
} from "./leafletToSourceItem";
import { lidlExternalId, websiteProductToSourceItem } from "./websiteToSourceItem";

const leafletMaslo = {
  candidate_key: "p1-v28-3-412-880",
  page_no: 1,
  source_bbox: { x: 38.2, y: 640.1, width: 210.4, height: 180.8 },
  source_text: "Máslo 250 g 19,90",
  product_name: "Máslo",
  brand: null,
  pack_qty: 1,
  pack_unit: "g",
  pack_unit_qty: 250,
  price_sale: 19.9,
  price_standard: null,
  price_loyalty: null,
  leaflet_valid_from: "2026-09-17",
  leaflet_valid_to: "2026-09-20",
  loyalty_required: null,
};

const websiteMaslo = {
  productId: 10044513,
  canonicalUrl: "/p/milkpol-maslo/p10044513",
  title: "MILKPOL Máslo",
  fullTitle: "MILKPOL Máslo",
  brand: "MILKPOL",
  analyticsCategory: "Food",
  wonCategoryPrimary:
    "Světy potřeb/Potraviny a blízké potraviny/Sýry, mléčné výrobky a vejce/Máslo",
  online: false,
  onlineAvailable: false,
  price: 19.9,
  oldPrice: 0,
  currency: "CZK",
  basePriceText: "250 g, 1 kg = 79,60 Kč",
  imageUrl: "https://imgproxy-retcat.assets.schwarz/example.png",
  eans: [],
  storeStartDate: 1789596000,
  storeEndDate: 1789941599,
  validFrom: 1789596000,
  validUntil: 1789941599,
  availabilityBadge: "Pouze v prodejnách od 17.09. - 20.09.",
  availabilityType: "IN_STORE_FROM_FUTURE_DATE_RANGE",
};

describe("Lidl pilot scope", () => {
  it("keeps food and drugstore items", () => {
    expect(classifyPilotScope({ rawName: "Máslo" }).category).toBe("food");
    expect(
      classifyPilotScope({
        rawName: "Floralys toaletní papír",
        analyticsCategory: "Near Food",
      }).in_scope,
    ).toBe(true);
  });

  it("drops alcohol, clothing-adjacent tools and other non-food", () => {
    expect(classifyPilotScope({ rawName: "Pivo výčepní 500 ml" }).in_scope).toBe(
      false,
    );
    expect(
      classifyPilotScope({ rawName: "Parkside vrtačka" }).category,
    ).toBe("out_of_scope");
    expect(
      classifyPilotScope({ rawName: "Silvercrest litinový hrnec" }).in_scope,
    ).toBe(false);
  });
});

describe("leaflet adapter", () => {
  it("maps parser facts without inventing product identity", () => {
    const item = leafletCandidateToSourceItem(leafletMaslo);
    expect(item).toMatchObject({
      retailer_id: "lidl",
      source_type: "leaflet",
      sales_channel: "store",
      price_type: "promo",
      external_id: null,
      raw_name: "Máslo",
      raw_brand: null,
      raw_quantity: 250,
      raw_unit: "g",
      raw_price: 19.9,
      valid_from: "2026-09-17",
      valid_to: "2026-09-20",
      page_number: 1,
      category: "food",
      in_scope: true,
      gtin: null,
    });
    expect(item?.fingerprint).toHaveLength(64);
  });

  it("maps the 21-field vision/OCR contract the same way", () => {
    const item = leafletPageOfferToSourceItem({
      store_id: "lidl",
      source_type: "leaflet",
      page_no: 1,
      valid_from: "2026-09-17",
      valid_to: "2026-09-20",
      extracted_name: "Máslo",
      price_total: 19.9,
      pack_qty: 1,
      pack_unit: "g",
      pack_unit_qty: 250,
      brand: null,
      category: null,
      ocr_crop_bbox: { x: 10, y: 20, w: 30, h: 40 },
    });
    expect(item?.bounding_box).toEqual({
      x: 10,
      y: 20,
      width: 30,
      height: 40,
    });
    expect(item?.image_source).toBe("leaflet_crop");
  });

  it("does not create a source item without a name", () => {
    expect(
      leafletCandidateToSourceItem({ ...leafletMaslo, product_name: null }),
    ).toBeNull();
  });

  it("uses SHA-256 of the file as the logical import key", () => {
    const bytes = new Uint8Array([1, 2, 3, 4]);
    const checksum = leafletFileChecksum(bytes);
    expect(leafletImportKey(checksum)).toEqual({
      retailer_id: "lidl",
      source_type: "leaflet",
      source_checksum: checksum,
    });
    expect(leafletFileChecksum(bytes)).toBe(checksum);
  });
});

describe("website adapter", () => {
  it("keeps p-id as the long-lived retailer identity", () => {
    expect(lidlExternalId(10044513, "/p/milkpol-maslo/p10044513")).toBe(
      "p10044513",
    );
    expect(lidlExternalId("p10044513")).toBe("p10044513");
  });

  it("maps the live Milkpol Máslo payload to a store website promo", () => {
    const item = websiteProductToSourceItem(websiteMaslo);
    expect(item).toMatchObject({
      retailer_id: "lidl",
      source_type: "website",
      sales_channel: "store",
      price_type: "promo",
      external_id: "p10044513",
      product_url: "https://www.lidl.cz/p/milkpol-maslo/p10044513",
      raw_name: "MILKPOL Máslo",
      raw_brand: "MILKPOL",
      raw_quantity: 250,
      raw_unit: "g",
      raw_price: 19.9,
      raw_regular_price: null,
      image_source: "retailer",
      valid_from: "2026-09-17",
      valid_to: "2026-09-20",
      category: "food",
      in_scope: true,
      gtin: null,
    });
    expect(item.image_url).toMatch(/^https:\/\/imgproxy-retcat\.assets\.schwarz\//);
  });

  it("does not treat missing GTIN as a hard error", () => {
    expect(() =>
      websiteProductToSourceItem({ ...websiteMaslo, eans: [], gtin: null }),
    ).not.toThrow();
  });
});

describe("leaflet and website stay two observations", () => {
  it("does not collapse the same price into one source item", () => {
    const leaflet = leafletCandidateToSourceItem(leafletMaslo);
    const website = websiteProductToSourceItem(websiteMaslo);
    expect(leaflet?.source_type).toBe("leaflet");
    expect(website.source_type).toBe("website");
    expect(leaflet?.fingerprint).not.toBe(website.fingerprint);
    expect(leaflet?.external_id).toBeNull();
    expect(website.external_id).toBe("p10044513");
  });
});
