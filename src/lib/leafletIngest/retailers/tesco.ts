import { decodeRepeated, extractHrefList, extractPdfUrls, filenameFromUrl, sanitizeInternalKey } from "../html";
import type { DiscoverContext, DiscoveredLeaflet, LeafletRetailerAdapter } from "../types";
import { parseCzechDateRange } from "../validity";

/**
 * Tesco CZ grocery listing URLs have moved / been bot-gated. Parser accepts
 * Publitas PDFs, direct .pdf links, and date ranges in filenames — same
 * shape as Billa/Albert when a listing HTML is available.
 */
export const TESCO_LISTING_URLS = [
  "https://www.itesco.cz/",
  "https://itesco.cz/akcni-letaky/",
  "https://nakup.itesco.cz/groceries/cs-CZ/promotions",
];

export function parseTescoListing(
  html: string,
  pageUrl: string,
): DiscoveredLeaflet[] {
  const items: DiscoveredLeaflet[] = [];
  const seen = new Set<string>();

  const pdfs = extractPdfUrls(html).filter((url) =>
    /tesco|letak|leaflet|publitas/i.test(url),
  );
  for (const pdfUrl of pdfs) {
    const decoded = decodeRepeated(pdfUrl);
    const range = parseCzechDateRange(decoded);
    const key = sanitizeInternalKey(filenameFromUrl(pdfUrl) || pdfUrl);
    if (seen.has(key)) continue;
    seen.add(key);
    items.push({
      retailerId: "tesco",
      title: filenameFromUrl(pdfUrl)?.replace(/\.pdf.*/i, "") || "Tesco leták",
      sourceUrl: pageUrl,
      pdfUrl,
      internalLeafletKey: key,
      validFrom: range.from,
      validTo: range.to,
      validityEvidence: range.evidence,
      filename: filenameFromUrl(pdfUrl),
    });
  }

  if (items.length > 0) return items;

  const hrefs = extractHrefList(html, /letak|leaflet|brochure|\.pdf/i);
  for (const href of hrefs) {
    const range = parseCzechDateRange(decodeRepeated(href));
    const key = sanitizeInternalKey(filenameFromUrl(href) || href);
    if (seen.has(key)) continue;
    seen.add(key);
    const isPdf = /\.pdf(\?|$)/i.test(href);
    items.push({
      retailerId: "tesco",
      title: filenameFromUrl(href) || "Tesco leták",
      sourceUrl: href,
      pdfUrl: isPdf ? href : null,
      internalLeafletKey: key,
      validFrom: range.from,
      validTo: range.to,
      validityEvidence: range.evidence,
      filename: filenameFromUrl(href),
    });
  }
  return items;
}

export const tescoAdapter: LeafletRetailerAdapter = {
  retailerId: "tesco",
  listingUrls: TESCO_LISTING_URLS,
  needsLiveSelector:
    "NEEDS_LIVE_SELECTOR: Tesco CZ grocery leaflet listing is 403/404 from this environment (nakup.itesco.cz / itesco.cz/akcni-letaky). Adapter parses Publitas/PDF HTML when a listing is provided.",
  async discover(ctx: DiscoverContext): Promise<DiscoveredLeaflet[]> {
    const errors: string[] = [];
    for (const url of TESCO_LISTING_URLS) {
      try {
        const response = await ctx.get(url, {
          headers: { accept: "text/html", "user-agent": "SetrikLeafletIngest/1.0" },
        });
        if (!response.ok) {
          errors.push(`${url} HTTP ${response.status}`);
          continue;
        }
        const items = parseTescoListing(await response.text(), url);
        if (items.length > 0) return items;
      } catch (error) {
        errors.push(`${url} ${error instanceof Error ? error.message : "error"}`);
      }
    }
    if (errors.length > 0) {
      throw new Error(`Tesco listing failed: ${errors.join("; ")}`);
    }
    return [];
  },
};
