import manifest from "@/data/leafletsR2Manifest.json";
import { resolveActiveLeaflets, type ActiveLeaflet } from "@/lib/activeLeaflet";

type StoredLeaflet = {
  id: string;
  cover_url: string;
  pdf_url: string;
};

/** HTTPS CDN URLs only; never expose a private/signed Storage URL in the public catalog. */
function publicAssetUrl(value: unknown): string | null {
  if (typeof value !== "string") return null;
  try {
    const url = new URL(value);
    if (url.protocol !== "https:" || url.username || url.password || url.search || url.hash) return null;
    return url.href;
  } catch {
    return null;
  }
}

/** Empty manifest means that the R2 export has not yet been performed. */
export function hasR2LeafletManifest(): boolean {
  return manifest.leaflets.length > 0;
}

/**
 * Manifest is a versioned build asset, not a public SQL query. Enforce validity
 * every request so yesterday's manifest never publishes an expired leaflet.
 * The three BILLA catalog editions remain distinct.
 */
export function getR2ActiveLeaflets(todayYmd: string, limit: number): ActiveLeaflet[] {
  const rows = manifest.leaflets as StoredLeaflet[];
  const byId = new Map(rows.map((row) => [row.id, row]));
  return resolveActiveLeaflets(rows, todayYmd, limit)
    .map((leaflet) => {
      const stored = byId.get(leaflet.id);
      const coverHref = publicAssetUrl(stored?.cover_url);
      const fileHref = publicAssetUrl(stored?.pdf_url);
      return coverHref && fileHref
        ? { ...leaflet, coverHref, fileHref, hasStoredDocument: true }
        : null;
    })
    .filter((leaflet): leaflet is ActiveLeaflet => leaflet != null);
}
