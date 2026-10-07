import { ACTIVE_LEAFLET_HOME_LIMIT, parseActiveLeaflet, type ActiveLeaflet } from "@/lib/activeLeaflet";

/** Revalidate cached API data and keep the current main edition of each store. */
export function selectHomeLeaflets(leaflets: ActiveLeaflet[], todayYmd: string): ActiveLeaflet[] {
  const current = leaflets.map(leaflet => parseActiveLeaflet({
    id: leaflet.id, retailer_id: leaflet.retailerId, filename: leaflet.title,
    source_url: leaflet.sourceUrl, valid_from: leaflet.validFrom, valid_to: leaflet.validTo,
    page_count: leaflet.pageCount, has_stored_document: leaflet.hasStoredDocument,
  }, todayYmd)).filter((leaflet): leaflet is NonNullable<typeof leaflet> => leaflet !== null);
  current.sort((a, b) => b.validFrom.localeCompare(a.validFrom) ||
    Number(/hypermarket/i.test(a.title)) - Number(/hypermarket/i.test(b.title)));
  const byRetailer = new Map<string, ActiveLeaflet>();
  for (const leaflet of current) {
    if (!byRetailer.has(leaflet.retailerId)) byRetailer.set(leaflet.retailerId, leaflet);
  }
  return [...byRetailer.values()].slice(0, ACTIVE_LEAFLET_HOME_LIMIT);
}
