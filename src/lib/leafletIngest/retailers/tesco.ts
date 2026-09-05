import { decodeRepeated, extractHrefList, extractPdfUrls, filenameFromUrl, sanitizeInternalKey } from "../html";
import type { DiscoverContext, DiscoveredLeaflet, LeafletRetailerAdapter } from "../types";
import { parseCzechDateRange } from "../validity";

export const TESCO_LISTING_URLS = ["https://www.itesco.cz/", "https://itesco.cz/akcni-letaky/", "https://nakup.itesco.cz/groceries/cs-CZ/promotions"];
export function parseTescoListing(html: string, pageUrl: string): DiscoveredLeaflet[] {
  const items: DiscoveredLeaflet[] = []; const seen = new Set<string>();
  const pdfs = extractPdfUrls(html).filter((url) => /tesco|letak|leaflet|publitas/i.test(url));
  for (const pdfUrl of pdfs) {
    const range = parseCzechDateRange(decodeRepeated(pdfUrl)); const key = sanitizeInternalKey(filenameFromUrl(pdfUrl) || pdfUrl); if (seen.has(key)) continue; seen.add(key);
    items.push({ retailerId: "tesco", title: filenameFromUrl(pdfUrl)?.replace(/\.pdf.*/i, "") || "Tesco leták", sourceUrl: pageUrl, pdfUrl, internalLeafletKey: key, validFrom: range.from, validTo: range.to, validityEvidence: range.evidence, filename: filenameFromUrl(pdfUrl) });
  }
  if (items.length > 0) return items;
  for (const href of extractHrefList(html, /letak|leaflet|brochure|\.pdf/i)) {
    const range = parseCzechDateRange(decodeRepeated(href)); const key = sanitizeInternalKey(filenameFromUrl(href) || href); if (seen.has(key)) continue; seen.add(key);
    const isPdf = /\.pdf(\?|$)/i.test(href); items.push({ retailerId: "tesco", title: filenameFromUrl(href) || "Tesco leták", sourceUrl: href, pdfUrl: isPdf ? href : null, internalLeafletKey: key, validFrom: range.from, validTo: range.to, validityEvidence: range.evidence, filename: filenameFromUrl(href) });
  }
  return items;
}
export const tescoAdapter: LeafletRetailerAdapter = {
  retailerId: "tesco", listingUrls: TESCO_LISTING_URLS, needsLiveSelector: "Tesco listing is often bot-gated; adapter parses direct PDF/Publitas HTML when reachable.",
  async discover(ctx: DiscoverContext) {
    const errors: string[] = [];
    for (const url of TESCO_LISTING_URLS) {
      try { const response = await ctx.get(url, { headers: { accept: "text/html", "user-agent": "SetrikLeafletIngest/1.0" } }); if (!response.ok) { errors.push(`${url} HTTP ${response.status}`); continue; } const items = parseTescoListing(await response.text(), url); if (items.length) return items; } catch (error) { errors.push(`${url} ${error instanceof Error ? error.message : "error"}`); }
    }
    if (errors.length) throw new Error(`Tesco listing failed: ${errors.join("; ")}`); return [];
  },
};
