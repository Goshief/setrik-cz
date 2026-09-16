import { describe, expect, it } from "vitest";
import { lidlPilotBadges } from "./badges";
import {
  leafletCandidateToSourceItem,
  leafletFileChecksum,
  leafletFingerprint,
  leafletImportKey,
  leafletPageOfferToSourceItem,
} from "./leafletToSourceItem";
import { classifyPilotScope } from "./pilotScope";
import {
  lidlExternalId,
  normalizeGtin,
  websiteProductToSourceItem,
} from "./websiteToSourceItem";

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
  it("keeps only food, non-alcoholic drinks and drugstore items", () => {
    expect(classifyPilotScope({ rawName: "Máslo" }).category).toBe("food");
    expect(classifyPilotScope({ rawName: "Nealkoholické pivo 500 ml" }).category).toBe(
      "non_alcoholic_drink",
    );
    expect(classifyPilotScope({ rawName: "Floralys toaletní papír" }).category).toBe(
      "drugstore",
    );
  });

  it.each([
    "Pivo výčepní 500 ml",
    "Parkside vrtačka",
    "Silvercrest litinový hrnec",
    "Esmara dámské šaty",
    "Zahradní sekačka",
    "Květina v květináči",
    "Kočičí granule",
    "Bezdrátová sluchátka",
  ])("drops out-of-scope item %s", (rawName) => {
    expect(classifyPilotScope({ rawName }).in_scope).toBe(false);
  });

  it("does not treat generic domácnost kitchenware as drugstore", () => {
    expect(
      classifyPilotScope({
        rawName: "Litinový hrnec",
        wonCategoryPrimary: "Světy potřeb/Kuchyně a domácnost/Nádobí",
      }).in_scope,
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
      raw_quantity: 250,
      raw_unit: "g",
      raw_price: 19.9,
      page_number: 1,
      category: "food",
      in_scope: true,
      gtin: null,
      image_url: null,
      image_source: null,
    });
  });

  it("keeps OCR crop coordinates only as source evidence", () => {
    const item = leafletPageOfferToSourceItem({
      page_no: 1,
      valid_from: "2026-09-17",
      valid_to: "2026-09-20",
      extracted_name: "Máslo",
      price_total: 19.9,
      pack_unit: "g",
      pack_unit_qty: 250,
      ocr_crop_bbox: { x: 10, y: 20, w: 30, h: 40 },
    });
    expect(item?.bounding_box).toEqual({ x: 10, y: 20, width: 30, height: 40 });
    expect(item?.image_url).toBeNull();
    expect(item?.image_source).toBeNull();
  });

  it("uses a canonical, rounded fingerprint serialization", () => {
    const base = {
      pageNumber: 1,
      rawName: "  MÁSLO   ",
      quantity: 250,
      unit: "G",
      price: 19.9,
      boundingBox: { x: 38.2001, y: 640.1001, width: 210.4001, height: 180.8001 },
    };
    expect(leafletFingerprint(base)).toBe(
      leafletFingerprint({
        ...base,
        rawName: "máslo",
        unit: "g",
        boundingBox: { x: 38.2002, y: 640.1002, width: 210.4002, height: 180.8002 },
      }),
    );
    expect(leafletFingerprint(base)).not.toBe(
      leafletFingerprint({ ...base, pageNumber: 2 }),
    );
    expect(leafletFingerprint({ ...base, unit: null })).toBe(
      leafletFingerprint({ ...base, unit: "   " }),
    );
  });

  it("uses SHA-256 bytes in the Lidl leaflet import tuple", () => {
    const bytes = new Uint8Array([1, 2, 3, 4]);
    const checksum = leafletFileChecksum(bytes);
    expect(leafletImportKey(checksum)).toEqual({
      retailer_id: "lidl",
      source_type: "leaflet",
      source_checksum: checksum,
    });
    expect(() => leafletImportKey("not-a-sha256")).toThrow();
  });
});

describe("website adapter", () => {
  it("keeps p-id as the long-lived retailer identity", () => {
    expect(lidlExternalId(10044513, "/p/milkpol-maslo/p10044513")).toBe(
      "p10044513",
    );
    expect(lidlExternalId("p10044513")).toBe("p10044513");
    expect(() => lidlExternalId("sku-10044513")).toThrow();
  });

  it("maps MILKPOL Máslo to a store website promo", () => {
    const item = websiteProductToSourceItem(websiteMaslo);
    expect(item).toMatchObject({
      source_type: "website",
      sales_channel: "store",
      price_type: "promo",
      external_id: "p10044513",
      raw_name: "MILKPOL Máslo",
      raw_quantity: 250,
      raw_unit: "g",
      raw_price: 19.9,
      image_source: "retailer",
      category: "food",
      in_scope: true,
      gtin: null,
    });
  });

  it("normalizes empty and invalid GTIN to null but keeps a valid GTIN", () => {
    expect(normalizeGtin("   ")).toBeNull();
    expect(normalizeGtin("4006381333932")).toBeNull();
    expect(normalizeGtin("4006381333931")).toBe("4006381333931");
    expect(
      websiteProductToSourceItem({
        ...websiteMaslo,
        gtin: "4006381333932",
        eans: ["4006381333931"],
      }).gtin,
    ).toBe("4006381333931");
  });
});

describe("observations and future badges", () => {
  it("keeps leaflet and website as two observations at the adapter boundary", () => {
    const observations = [
      leafletCandidateToSourceItem(leafletMaslo),
      websiteProductToSourceItem(websiteMaslo),
    ].filter((item) => item !== null);
    expect(observations).toHaveLength(2);
    expect(observations.map((item) => item.source_type)).toEqual(["leaflet", "website"]);
    expect(new Set(observations.map((item) => item.fingerprint)).size).toBe(2);
    expect(observations.map((item) => item.raw_price)).toEqual([19.9, 19.9]);
  });

  it("maps source, channel and price type to future UI badges", () => {
    const leaflet = leafletCandidateToSourceItem(leafletMaslo)!;
    const website = websiteProductToSourceItem(websiteMaslo);
    expect(lidlPilotBadges(leaflet)).toEqual(["Leták"]);
    expect(lidlPilotBadges(website)).toEqual(["Pouze v prodejnách"]);
    expect(lidlPilotBadges({ ...website, price_type: "club" })).toEqual([
      "Pouze v prodejnách",
      "Lidl Plus",
    ]);
  });
});
