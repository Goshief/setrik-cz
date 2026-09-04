import {
  ACTIVE_LEAFLET_READ_LIMIT,
  isCurrentlyValidLeaflet,
  LEAFLET_CATALOG_PATH,
  selectRenderableHomeLeaflets,
  type ActiveLeaflet,
} from "@/lib/activeLeaflet";

export type CatalogRetailer = {
  id: string;
  name: string;
};

export function normalizeCatalogRetailerId(
  value: string | null | undefined,
): string | null {
  const id = (value ?? "").trim().toLowerCase();
  return id.length > 0 ? id : null;
}

export function letakyCatalogPath(retailerId?: string | null): string {
  const id = normalizeCatalogRetailerId(retailerId);
  if (!id) return LEAFLET_CATALOG_PATH;
  return `${LEAFLET_CATALOG_PATH}?retailer=${encodeURIComponent(id)}`;
}

export function formatLeafletPageCount(pageCount: number | null | undefined): string | null {
  if (pageCount == null || !Number.isFinite(pageCount) || pageCount < 1) return null;
  const n = Math.trunc(pageCount);
  if (n === 1) return "1 strana";
  if (n >= 2 && n <= 4) return `${n} strany`;
  return `${n} stran`;
}

export function selectValidCatalogLeaflets(
  leaflets: readonly unknown[],
  todayYmd: string,
  limit = ACTIVE_LEAFLET_READ_LIMIT,
): ActiveLeaflet[] {
  return selectRenderableHomeLeaflets(leaflets, limit).filter((leaflet) =>
    isCurrentlyValidLeaflet(leaflet.validFrom, leaflet.validTo, todayYmd),
  );
}

export function uniqueCatalogRetailers(
  leaflets: readonly ActiveLeaflet[],
): CatalogRetailer[] {
  const seen = new Map<string, string>();
  for (const leaflet of leaflets) {
    const id = normalizeCatalogRetailerId(leaflet.retailerId);
    if (!id || seen.has(id)) continue;
    seen.set(id, leaflet.retailerName);
  }
  return [...seen.entries()]
    .map(([id, name]) => ({ id, name }))
    .sort((a, b) => a.name.localeCompare(b.name, "cs"));
}

export function filterCatalogLeafletsByRetailer(
  leaflets: readonly ActiveLeaflet[],
  retailerId: string | null | undefined,
): ActiveLeaflet[] {
  const selected = normalizeCatalogRetailerId(retailerId);
  if (!selected) return [...leaflets];
  return leaflets.filter(
    (leaflet) => normalizeCatalogRetailerId(leaflet.retailerId) === selected,
  );
}

export function resolveCatalogRetailerSelection(
  retailers: readonly CatalogRetailer[],
  retailerId: string | null | undefined,
): string | null {
  const selected = normalizeCatalogRetailerId(retailerId);
  if (!selected) return null;
  return retailers.some((retailer) => retailer.id === selected) ? selected : null;
}
