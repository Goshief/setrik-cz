import { normalizeRadiusKm } from "@/lib/locationPreferences";

export const NEARBY_BRANCH_QUERY_LIMIT = 500;
export const NEARBY_BRANCH_RESPONSE_LIMIT = 100;
export const MAPY_SUGGESTION_LIMIT = 8;

export type NearbyLocationQuery = {
  latitude: number;
  longitude: number;
  radiusKm: number;
};

export type MapySuggestion = {
  id: string;
  label: string;
  latitude: number;
  longitude: number;
  city: string;
  postcode: string;
};

function finiteInRange(
  value: string | null,
  min: number,
  max: number,
): number | null {
  if (value == null || value.trim() === "") return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed >= min && parsed <= max
    ? parsed
    : null;
}

export function parseNearbyLocationQuery(
  searchParams: URLSearchParams,
): NearbyLocationQuery | null {
  const latitude = finiteInRange(searchParams.get("lat"), -90, 90);
  const longitude = finiteInRange(searchParams.get("lng"), -180, 180);
  const rawRadius = finiteInRange(searchParams.get("radiusKm"), 0.1, 50);
  if (latitude == null || longitude == null || rawRadius == null) return null;
  return {
    latitude,
    longitude,
    radiusKm: normalizeRadiusKm(rawRadius),
  };
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === "object"
    ? (value as Record<string, unknown>)
    : null;
}

function regionalValue(
  regionalStructure: unknown,
  types: readonly string[],
): string {
  if (!Array.isArray(regionalStructure)) return "";
  for (const item of regionalStructure) {
    const row = asRecord(item);
    if (
      row &&
      types.includes(String(row.type ?? "")) &&
      typeof row.name === "string"
    ) {
      return row.name.trim();
    }
  }
  return "";
}

export function parseMapySuggestions(payload: unknown): MapySuggestion[] {
  const root = asRecord(payload);
  const rawItems = Array.isArray(root?.items)
    ? root.items
    : Array.isArray(root?.result)
      ? root.result
      : [];

  const suggestions: MapySuggestion[] = [];
  for (const rawItem of rawItems) {
    const item = asRecord(rawItem);
    const position = asRecord(item?.position);
    if (!item || !position) continue;
    const longitude = Number(position.lon);
    const latitude = Number(position.lat);
    if (
      !Number.isFinite(latitude) ||
      !Number.isFinite(longitude) ||
      latitude < 48.4 ||
      latitude > 51.2 ||
      longitude < 11.8 ||
      longitude > 19
    ) {
      continue;
    }
    const name = typeof item.name === "string" ? item.name.trim() : "";
    const location =
      typeof item.location === "string" ? item.location.trim() : "";
    const label = [name, location && location !== name ? location : ""]
      .filter(Boolean)
      .join(", ");
    if (!label) continue;

    suggestions.push({
      id: `${latitude}:${longitude}:${label}`,
      label,
      latitude,
      longitude,
      city: regionalValue(item.regionalStructure, [
        "regional.municipality",
        "regional.municipality_part",
      ]),
      postcode:
        typeof item.zip === "string" || typeof item.zip === "number"
          ? String(item.zip)
          : "",
    });
  }
  return suggestions.slice(0, MAPY_SUGGESTION_LIMIT);
}
