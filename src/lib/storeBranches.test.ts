import { describe, expect, it } from "vitest";
import {
  selectStoreBranchesForPreferences,
  type StoreBranchRow,
} from "@/lib/storeBranches";

const branches: StoreBranchRow[] = [
  {
    id: 1,
    retailer_id: "lidl",
    branch_name: "Lidl Vyškov",
    address_line: "Brněnská 471/11",
    city: "Vyškov",
    postal_code: "68201",
    latitude: 49.27417,
    longitude: 16.99199,
    is_active: true,
  },
  {
    id: 2,
    retailer_id: "kaufland",
    branch_name: "Kaufland Vyškov",
    address_line: "Cukrovarská 492/4",
    city: "Vyškov",
    postal_code: "682 01",
    latitude: 49.2746053,
    longitude: 16.99461,
    is_active: true,
  },
  {
    id: 3,
    retailer_id: "albert",
    branch_name: "Albert Brno",
    address_line: "Brno",
    city: "Brno",
    postal_code: "60200",
    latitude: 49.1951,
    longitude: 16.6068,
    is_active: true,
  },
];

describe("store branch selection", () => {
  it("převede GPS radius na povolené retailer store_id", () => {
    const result = selectStoreBranchesForPreferences(branches, {
      city: "",
      postcode: "",
      latitude: 49.2775,
      longitude: 16.9989,
      radiusKm: 3,
    });

    expect(result).toEqual({
      mode: "radius",
      allowedStoreIds: ["kaufland", "lidl"],
      branchCount: 2,
      storeDistancesKm: {
        kaufland: expect.any(Number),
        lidl: expect.any(Number),
      },
    });
    expect(result.storeDistancesKm?.lidl).toBeLessThan(1);
    expect(result.storeDistancesKm?.kaufland).toBeLessThan(1);
  });

  it("ruční město a PSČ spáruje bez ohledu na mezery a diakritiku", () => {
    const result = selectStoreBranchesForPreferences(branches, {
      city: "Vyskov",
      postcode: "682 01",
      latitude: null,
      longitude: null,
      radiusKm: 1,
    });

    expect(result.mode).toBe("area");
    expect(result.allowedStoreIds).toEqual(["kaufland", "lidl"]);
    expect(result.branchCount).toBe(2);
  });

  it("bez nastavené oblasti geografický filtr nevynucuje", () => {
    expect(
      selectStoreBranchesForPreferences(branches, {
        city: "",
        postcode: "",
        latitude: null,
        longitude: null,
        radiusKm: 5,
      }),
    ).toEqual({
      mode: "unset",
      allowedStoreIds: undefined,
      branchCount: 0,
      storeDistancesKm: undefined,
    });
  });
});
