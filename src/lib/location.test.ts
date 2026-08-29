import { describe, expect, it } from "vitest";
import {
  boundingBoxForRadius,
  branchesWithinRadius,
  distanceKm,
  nearestRetailersWithinPreferences,
} from "./location";

const vyskov = { latitude: 49.2775, longitude: 16.9989 };

describe("location filtering", () => {
  it("calculates zero distance for identical coordinates", () => {
    expect(distanceKm(vyskov, vyskov)).toBeCloseTo(0, 8);
  });

  it("keeps only active branches inside the selected radius and sorts nearest first", () => {
    const branches = [
      { id: 1, retailerId: "a", latitude: 49.2865, longitude: 16.9989, active: true },
      { id: 2, retailerId: "b", latitude: 49.3675, longitude: 16.9989, active: true },
      { id: 3, retailerId: "c", latitude: 49.278, longitude: 16.9989, active: false },
    ];
    const result = branchesWithinRadius(branches, { ...vyskov, radiusKm: 3 });
    expect(result.map(branch => branch.id)).toEqual([1]);
    expect(result[0].distanceKm).toBeGreaterThan(0);
    expect(result[0].distanceKm).toBeLessThan(3);
  });

  it("limits results to the requested number of distinct retailers", () => {
    const branches = [
      { id: "a1", retailerId: "a", latitude: 49.278, longitude: 16.9989 },
      { id: "a2", retailerId: "a", latitude: 49.279, longitude: 16.9989 },
      { id: "b1", retailerId: "b", latitude: 49.280, longitude: 16.9989 },
      { id: "c1", retailerId: "c", latitude: 49.281, longitude: 16.9989 },
    ];
    const result = nearestRetailersWithinPreferences(branches, { ...vyskov, radiusKm: 5, maxStores: 2 });
    expect(new Set(result.map(branch => branch.retailerId))).toEqual(new Set(["a", "b"]));
    expect(result.map(branch => branch.id)).toEqual(["a1", "a2", "b1"]);
  });

  it("creates a bounded query box that contains the radius edges", () => {
    const box = boundingBoxForRadius(vyskov, 50);
    expect(box.minLatitude).toBeLessThan(vyskov.latitude);
    expect(box.maxLatitude).toBeGreaterThan(vyskov.latitude);
    expect(box.minLongitude).toBeLessThan(vyskov.longitude);
    expect(box.maxLongitude).toBeGreaterThan(vyskov.longitude);
    expect(
      distanceKm(vyskov, {
        latitude: box.maxLatitude,
        longitude: vyskov.longitude,
      }),
    ).toBeCloseTo(50, 0);
  });

  it("supports a 100 metre radius", () => {
    const result = branchesWithinRadius(
      [
        { id: 1, retailerId: "a", latitude: 49.2779, longitude: 16.9989 },
        { id: 2, retailerId: "b", latitude: 49.279, longitude: 16.9989 },
      ],
      { ...vyskov, radiusKm: 0.1 },
    );
    expect(result.map((branch) => branch.id)).toEqual([1]);
  });
});
