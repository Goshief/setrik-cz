import { loadCatalogLeaflets } from "@/lib/loadActiveLeaflets";

/** Authorize only editions already exposed by the public catalog, including future editions. */
export async function publicLeafletAccess(id: string): Promise<Response | null> {
  const result = await loadCatalogLeaflets().catch(() => ({ leaflets: [], unavailable: true }));
  if (result.unavailable) return Response.json({ error: "leaflet_catalog_unavailable" }, { status: 503, headers: { "Cache-Control": "no-store" } });
  if (!result.leaflets.some(leaflet => leaflet.id === id)) {
    return Response.json({ error: "leaflet_not_found" }, { status: 404, headers: { "Cache-Control": "no-store" } });
  }
  return null;
}
