/** Official hosts the public leaflet reader may proxy. Never widen this to arbitrary URLs. */
export const MAX_LEAFLET_PDF_BYTES = 75 * 1024 * 1024;
export const MAX_LEAFLET_COVER_BYTES = 2 * 1024 * 1024;

export const PDF_SOURCE_HOSTS = new Set([
  "view.publitas.com",
  "liveecpaperdmp.blob.core.windows.net",
  "assets.leaflets.schwarz",
  "gapi.globus.cz",
  "digitalcontent.api.tesco.com",
  "www.rossmann.cz",
]);

export const COVER_SOURCE_HOSTS = new Set([
  "action-offers.globus.cz",
  "imgproxy.leaflets.schwarz",
  "letaky.albert.cz",
  "digitalcontent.api.tesco.com",
  "files.rewe.co.at",
]);

export function allowedPdfSource(value: unknown): URL | null {
  if (typeof value !== "string") return null;
  try {
    const url = new URL(value);
    // Only the official date-named Penny viewer, not arbitrary REWE paths.
    if (url.origin === "https://files.rewe.co.at" && !url.username && !url.password && !url.port && !url.search && !url.hash) {
      const direct = /^\/PennyIntLeaflet\/CZ\/(\d{2}_\d{2}_20\d{2})_[a-z0-9]+(?:[_-][a-z0-9]+)*\/files\/assets\/common\/downloads\/(\d{2}_\d{2}_20\d{2})\.pdf$/i.exec(url.pathname);
      if (direct && direct[1]!.slice(0, 6) === direct[2]!.slice(0, 6) && Math.abs(Number(direct[1]!.slice(6)) - Number(direct[2]!.slice(6))) <= 1) return url;
      const match = /^\/PennyIntLeaflet\/CZ\/(\d{2}_\d{2}_20\d{2})_[a-z0-9]+(?:[_-][a-z0-9]+)*\/?$/i.exec(url.pathname);
      if (match) return new URL(url.origin + url.pathname.replace(/\/$/, "") + "/files/assets/common/downloads/" + match[1] + ".pdf");
    }
    return url.protocol === "https:" && !url.username && !url.password && !url.port &&
      PDF_SOURCE_HOSTS.has(url.hostname.toLowerCase()) &&
      (url.pathname.toLowerCase().endsWith(".pdf") ||
        (url.hostname === "gapi.globus.cz" && url.pathname === "/OnlineAsset/3/asset" && /^[\da-f-]{36}$/i.test(url.searchParams.get("assetID") ?? "")) ||
        (url.hostname === "www.rossmann.cz" && /^\/obsah\/[^/]*--pdf-[^/]+\/akcni-letak-[\w-]+$/.test(url.pathname)))
      ? url
      : null;
  } catch {
    return null;
  }
}

export function allowedCoverSource(value: unknown): URL | null {
  if (typeof value !== "string") return null;
  try {
    const url = new URL(value);
    return url.protocol === "https:" && !url.username && !url.password && !url.port &&
      COVER_SOURCE_HOSTS.has(url.hostname.toLowerCase()) &&
      (/\.(png|jpe?g|webp)$/i.test(url.pathname) ||
        (url.hostname === "action-offers.globus.cz" && /^\/[a-f0-9]{32}$/i.test(url.pathname)))
      ? url
      : null;
  } catch {
    return null;
  }
}


/** Penny currently publishes its complete leaflet in an official HTML viewer. */
export function allowedViewerSource(value: unknown): URL | null {
  if (typeof value !== "string") return null;
  try {
    const url = new URL(value);
    return url.protocol === "https:" && !url.username && !url.password && !url.port &&
      url.hostname === "files.rewe.co.at" && /^\/PennyIntLeaflet\/CZ\/[\w-]+\/?$/.test(url.pathname) ? url : null;
  } catch { return null; }
}
