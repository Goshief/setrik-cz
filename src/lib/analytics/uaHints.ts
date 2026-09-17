/**
 * Coarse UA hints for analytics. Full user-agent strings are never persisted.
 */

export type DeviceCategory = "mobile" | "tablet" | "desktop" | "bot" | null;
export type BrowserFamily =
  | "chrome"
  | "safari"
  | "firefox"
  | "edge"
  | "opera"
  | "samsung"
  | "other"
  | null;

export function parseDeviceCategory(ua: string | null | undefined): DeviceCategory {
  if (!ua) return null;
  const value = ua.toLowerCase();
  if (/(bot|crawl|spider|slurp|bingpreview|facebookexternalhit|whatsapp|telegram)/.test(value)) {
    return "bot";
  }
  if (/ipad|tablet|playbook|silk/.test(value)) return "tablet";
  if (/mobile|iphone|android.+mobile|opera mini|windows phone/.test(value)) return "mobile";
  return "desktop";
}

export function parseBrowserFamily(ua: string | null | undefined): BrowserFamily {
  if (!ua) return null;
  const value = ua.toLowerCase();
  if (value.includes("edg/")) return "edge";
  if (value.includes("opr/") || value.includes("opera")) return "opera";
  if (value.includes("samsungbrowser")) return "samsung";
  if (value.includes("firefox") || value.includes("fxios")) return "firefox";
  if (value.includes("chrome") || value.includes("crios")) return "chrome";
  if (value.includes("safari")) return "safari";
  return "other";
}
