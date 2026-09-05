import type { ActiveLeaflet } from "@/lib/activeLeaflet";

export const ALL_RETAILERS = "all";

export function normalizeRetailerFilter(value: string | null | undefined): string {
  const normalized = String(value ?? "").trim().toLowerCase();
  return normalized || ALL_RETAILERS;
}

export function leafletRetailers(leaflets: readonly ActiveLeaflet[]) {
  const map = new Map<string, string>();
  for (const leaflet of leaflets) {
    if (!leaflet.retailerId) continue;
    map.set(leaflet.retailerId.toLowerCase(), leaflet.retailerName || leaflet.retailerId);
  }
  return [...map.entries()]
    .map(([id, name]) => ({ id, name }))
    .sort((a, b) => a.name.localeCompare(b.name, "cs"));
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
