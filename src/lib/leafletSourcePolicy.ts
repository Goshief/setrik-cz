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
  const penny="https://files.rewe.co.at/PennyIntLeaflet/CZ/16_12_2026_vc";
  if(value===penny||value===penny+"/")return new URL(penny+"/files/assets/common/downloads/16_12_2026.pdf");
  if (typeof value !== "string") return null;
  try {
    const url = new URL(value);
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
