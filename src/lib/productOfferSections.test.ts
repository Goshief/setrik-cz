import { describe, expect, it } from "vitest";
import { classifyProductOfferSection } from "./productOfferSections";

describe("product offer source sections", () => {
  it("classifies leaflet source as leaflet", () => {
    expect(classifyProductOfferSection({ sourceType: "leaflet", leafletId: null })).toBe("leaflet");
  });

  it("classifies explicit leaflet id as leaflet even when source type drifts", () => {
    expect(classifyProductOfferSection({ sourceType: "regular", leafletId: "abc" })).toBe("leaflet");
  });

  it("classifies regular and eshop prices as current", () => {
    expect(classifyProductOfferSection({ sourceType: "regular", leafletId: null })).toBe("current");
    expect(classifyProductOfferSection({ sourceType: "eshop", leafletId: null })).toBe("current");
  });
});
