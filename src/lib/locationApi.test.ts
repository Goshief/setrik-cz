import { describe, expect, it } from "vitest";
import {
  MAPY_SUGGESTION_LIMIT,
  parseMapySuggestions,
  parseNearbyLocationQuery,
} from "./locationApi";

describe("location API validation", () => {
  it("accepts valid Czech coordinates and fractional radius", () => {
    expect(
      parseNearbyLocationQuery(
        new URLSearchParams("lat=50.0755&lng=14.4378&radiusKm=12.4"),
      ),
    ).toEqual({
      latitude: 50.0755,
      longitude: 14.4378,
      radiusKm: 12.4,
    });
  });

  it.each([
    "lng=14&radiusKm=5",
    "lat=91&lng=14&radiusKm=5",
    "lat=50&lng=181&radiusKm=5",
    "lat=50&lng=14&radiusKm=0",
    "lat=50&lng=14&radiusKm=50.1",
  ])("rejects an invalid or incomplete request: %s", (query) => {
    expect(parseNearbyLocationQuery(new URLSearchParams(query))).toBeNull();
  });
});

describe("Mapy.com suggestion parsing", () => {
  it("normalizes address data and keeps only Czech coordinates", () => {
    const suggestions = parseMapySuggestions({
      items: [
        {
          name: "Václavské náměstí 1",
          location: "Praha 1, Česko",
          position: { lat: 50.083, lon: 14.423 },
          zip: "110 00",
          regionalStructure: [
            { type: "regional.municipality", name: "Praha" },
          ],
        },
        {
          name: "Vídeň",
          location: "Rakousko",
          position: { lat: 48.208, lon: 16.373 },
        },
      ],
    });
    expect(suggestions).toEqual([
      expect.objectContaining({
        label: "Václavské náměstí 1, Praha 1, Česko",
        latitude: 50.083,
        longitude: 14.423,
        city: "Praha",
        postcode: "110 00",
      }),
    ]);
  });

  it("enforces the response limit", () => {
    const items = Array.from({ length: 20 }, (_, index) => ({
      name: `Místo ${index}`,
      position: { lat: 49.5, lon: 15 + index / 100 },
    }));
    expect(parseMapySuggestions({ items })).toHaveLength(MAPY_SUGGESTION_LIMIT);
  });
});
