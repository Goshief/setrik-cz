/** Official hosts the public leaflet reader may proxy. Never widen this to arbitrary URLs. */
export const MAX_LEAFLET_PDF_BYTES = 50 * 1024 * 1024;
export const MAX_LEAFLET_COVER_BYTES = 2 * 1024 * 1024;

export const PDF_SOURCE_HOSTS = new Set([
  "view.publitas.com",
  "liveecpaperdmp.blob.core.windows.net",
  "assets.leaflets.schwarz",
]);

export const COVER_SOURCE_HOSTS = new Set([
  "imgproxy.leaflets.schwarz",
  "letaky.albert.cz",
]);

export function allowedPdfSource(value: unknown): URL | null {
  if (typeof value !== "string") return null;
  try {
    const url = new URL(value);
    return url.protocol === "https:" &&
      PDF_SOURCE_HOSTS.has(url.hostname.toLowerCase()) &&
      url.pathname.toLowerCase().endsWith(".pdf")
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
    return url.protocol === "https:" &&
      COVER_SOURCE_HOSTS.has(url.hostname.toLowerCase()) &&
      /\.(png|jpe?g|webp)$/i.test(url.pathname)
      ? url
      : null;
  } catch {
    return null;
  }
}
