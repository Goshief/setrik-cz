import { branchesWithinRadius } from "@/lib/location";

export type StoreBranchRow = {
  id: string | number;
  retailer_id: string;
  branch_name: string | null;
  address_line: string | null;
  city: string | null;
  postal_code: string | null;
  latitude: number;
  longitude: number;
  is_active: boolean;
};

export type BranchFilterPreferences = {
  city: string;
  postcode: string;
  latitude: number | null;
  longitude: number | null;
  radiusKm: 1 | 3 | 5 | 10 | 20;
};

export type StoreBranchSelection = {
  mode: "radius" | "area" | "unset";
  allowedStoreIds: string[] | undefined;
  branchCount: number;
  /** Nejkratší vzdušná vzdálenost k aktivní pobočce každého řetězce. */
  storeDistancesKm: Record<string, number> | undefined;
};

function normalizeText(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .toLocaleLowerCase("cs-CZ");
}

function normalizePostcode(value: string): string {
  return value.replace(/\D/g, "");
}

function uniqueRetailers(branches: readonly StoreBranchRow[]): string[] {
  return [...new Set(branches.map((branch) => String(branch.retailer_id)))].sort();
}

export function hasConfiguredLocation(
  preferences: BranchFilterPreferences,
): boolean {
  return Boolean(
    (preferences.latitude != null && preferences.longitude != null) ||
      preferences.city.trim() ||
      normalizePostcode(preferences.postcode),
  );
}

export function selectStoreBranchesForPreferences(
  branches: readonly StoreBranchRow[],
  preferences: BranchFilterPreferences,
): StoreBranchSelection {
  const active = branches.filter((branch) => branch.is_active !== false);

  if (
    preferences.latitude != null &&
    preferences.longitude != null
  ) {
    const nearby = branchesWithinRadius(
      active.map((branch) => ({
        ...branch,
        retailerId: branch.retailer_id,
        active: branch.is_active,
      })),
      {
        latitude: preferences.latitude,
        longitude: preferences.longitude,
        radiusKm: preferences.radiusKm,
      },
    );
    const storeDistancesKm: Record<string, number> = {};
    for (const branch of nearby) {
      const retailerId = String(branch.retailer_id);
      const known = storeDistancesKm[retailerId];
      if (known == null || branch.distanceKm < known) {
        storeDistancesKm[retailerId] = branch.distanceKm;
      }
    }
    return {
      mode: "radius",
      allowedStoreIds: uniqueRetailers(nearby),
      branchCount: nearby.length,
      storeDistancesKm,
    };
  }

  const city = normalizeText(preferences.city);
  const postcode = normalizePostcode(preferences.postcode);
  if (city || postcode) {
    const matching = active.filter((branch) => {
      const cityMatches = !city || normalizeText(branch.city ?? "") === city;
      const postcodeMatches =
        !postcode || normalizePostcode(branch.postal_code ?? "") === postcode;
      return cityMatches && postcodeMatches;
    });
    return {
      mode: "area",
      allowedStoreIds: uniqueRetailers(matching),
      branchCount: matching.length,
      storeDistancesKm: undefined,
    };
  }

  return {
    mode: "unset",
    allowedStoreIds: undefined,
    branchCount: 0,
    storeDistancesKm: undefined,
  };
}
