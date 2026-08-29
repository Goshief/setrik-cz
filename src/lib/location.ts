export type Coordinates = { latitude: number; longitude: number };

export type BranchLocation = Coordinates & {
  id: string | number;
  retailerId: string | number;
  active?: boolean;
};

export type LocationFilterPreferences = Coordinates & {
  radiusKm: number;
  maxStores: 1 | 2 | 3;
};

const EARTH_RADIUS_KM = 6371.0088;
const KM_PER_LATITUDE_DEGREE = 111.32;

const toRadians = (degrees: number) => (degrees * Math.PI) / 180;

export function distanceKm(a: Coordinates, b: Coordinates): number {
  const lat1 = toRadians(a.latitude);
  const lat2 = toRadians(b.latitude);
  const deltaLat = toRadians(b.latitude - a.latitude);
  const deltaLon = toRadians(b.longitude - a.longitude);
  const sinLat = Math.sin(deltaLat / 2);
  const sinLon = Math.sin(deltaLon / 2);
  const h = sinLat * sinLat + Math.cos(lat1) * Math.cos(lat2) * sinLon * sinLon;
  return 2 * EARTH_RADIUS_KM * Math.asin(Math.min(1, Math.sqrt(h)));
}

export type CoordinateBounds = {
  minLatitude: number;
  maxLatitude: number;
  minLongitude: number;
  maxLongitude: number;
};

export function boundingBoxForRadius(
  origin: Coordinates,
  radiusKm: number,
): CoordinateBounds {
  const latitudeDelta = radiusKm / KM_PER_LATITUDE_DEGREE;
  const longitudeScale = Math.max(
    0.01,
    Math.cos(toRadians(origin.latitude)),
  );
  const longitudeDelta = radiusKm / (KM_PER_LATITUDE_DEGREE * longitudeScale);
  return {
    minLatitude: Math.max(-90, origin.latitude - latitudeDelta),
    maxLatitude: Math.min(90, origin.latitude + latitudeDelta),
    minLongitude: Math.max(-180, origin.longitude - longitudeDelta),
    maxLongitude: Math.min(180, origin.longitude + longitudeDelta),
  };
}

export function branchesWithinRadius<T extends BranchLocation>(
  branches: readonly T[],
  prefs: Pick<LocationFilterPreferences, "latitude" | "longitude" | "radiusKm">,
): Array<T & { distanceKm: number }> {
  const origin = { latitude: prefs.latitude, longitude: prefs.longitude };
  return branches
    .filter(branch => branch.active !== false)
    .map(branch => ({ ...branch, distanceKm: distanceKm(origin, branch) }))
    .filter(branch => branch.distanceKm <= prefs.radiusKm)
    .sort((a, b) => a.distanceKm - b.distanceKm);
}

export function nearestRetailersWithinPreferences<T extends BranchLocation>(
  branches: readonly T[],
  prefs: LocationFilterPreferences,
): Array<T & { distanceKm: number }> {
  const nearby = branchesWithinRadius(branches, prefs);
  const selectedRetailers = new Set<string>();
  const result: Array<T & { distanceKm: number }> = [];

  for (const branch of nearby) {
    const retailerKey = String(branch.retailerId);
    if (!selectedRetailers.has(retailerKey)) {
      if (selectedRetailers.size >= prefs.maxStores) continue;
      selectedRetailers.add(retailerKey);
    }
    result.push(branch);
  }

  return result;
}
