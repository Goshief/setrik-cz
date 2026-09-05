import type { ActiveLeaflet } from "@/lib/activeLeaflet";

export const ALL_RETAILERS = "all";

export type LeafletRetailerFacet = {
  id: string;
  name: string;
  count: number;
};

export function normalizeRetailerFilter(value: string | null | undefined): string {
  const normalized = String(value ?? "").trim().toLowerCase();
  return normalized || ALL_RETAILERS;
}

export function leafletRetailers(leaflets: readonly ActiveLeaflet[]): LeafletRetailerFacet[] {
  const map = new Map<string, LeafletRetailerFacet>();
  for (const leaflet of leaflets) {
    const id = leaflet.retailerId.trim().toLowerCase();
    if (!id) continue;
    const existing = map.get(id);
    if (existing) {
      existing.count += 1;
      continue;
    }
    map.set(id, {
      id,
      name: leaflet.retailerName || leaflet.retailerId,
      count: 1,
    });
  }
  return [...map.values()].sort((a, b) => a.name.localeCompare(b.name, "cs"));
}

export function resolveRetailerFilter(
  value: string | null | undefined,
  retailers: readonly LeafletRetailerFacet[],
): string {
  const normalized = normalizeRetailerFilter(value);
  if (normalized === ALL_RETAILERS) return ALL_RETAILERS;
  return retailers.some((retailer) => retailer.id === normalized)
    ? normalized
    : ALL_RETAILERS;
}

export function filterLeafletsByRetailer(
  leaflets: readonly ActiveLeaflet[],
  retailer: string,
): ActiveLeaflet[] {
  const normalized = normalizeRetailerFilter(retailer);
  if (normalized === ALL_RETAILERS) return [...leaflets];
  return leaflets.filter((leaflet) => leaflet.retailerId.toLowerCase() === normalized);
}

export function letakyCatalogPath(retailer: string | null): string {
  const normalized = normalizeRetailerFilter(retailer);
  return normalized === ALL_RETAILERS
    ? "/letaky"
    : `/letaky?retailer=${encodeURIComponent(normalized)}`;
}
