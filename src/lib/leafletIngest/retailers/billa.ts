import { absUrl, decodeRepeated, extractHrefList, filenameFromUrl, sanitizeInternalKey } from "../html";
import type { DiscoverContext, DiscoveredLeaflet, LeafletRetailerAdapter } from "../types";
import { parseCzechDateRange } from "../validity";

const LISTING_URL = "https://www.billa.cz/akcni-letaky";
const DETAIL_HREF =
  /(?:\/akcni-letaky\/[^?#]+|\/letaky-billa(?:\?tab=letaky-billa\/[^&]+)?)/i;

export function parseBillaListing(html: string, pageUrl = LISTING_URL): string[] {
  return extractHrefList(html, DETAIL_HREF)
    .filter((href) => !href.endsWith("/akcni-letaky"))
    .map((href) => absUrl(href, pageUrl));
}

export function parseBillaDetail(
  html: string,
  pageUrl: string,
): DiscoveredLeaflet[] {
  const items: DiscoveredLeaflet[] = [];
  const seen = new Set<string>();
  const pdfRe =
    /https:\/\/view\.publitas\.com\/[^"'\\\s]+?\.pdf(?:\?[^"'\\\s]*)?/gi;
  for (const match of html.matchAll(pdfRe)) {
    const pdfUrl = match[0].replace(/&amp;/g, "&");
    const decoded = decodeRepeated(pdfUrl);
    const range = parseCzechDateRange(decoded);
    const pageRange = parseCzechDateRange(html.slice(0, 20_000));
    const from = range.from ?? pageRange.from;
    const to = range.to ?? pageRange.to;
    const idMatch = pdfUrl.match(/view\.publitas\.com\/\d+\/(\d+)\//);
    const key = sanitizeInternalKey(
      idMatch?.[1] || filenameFromUrl(pdfUrl) || pageUrl,
    );
    if (seen.has(key)) continue;
    seen.add(key);
    items.push({
      retailerId: "billa",
      title:
        filenameFromUrl(pdfUrl)?.replace(/\.pdf.*/i, "") ||
        "Billa leták",
      sourceUrl: pageUrl,
      pdfUrl,
      internalLeafletKey: key,
      validFrom: from,
      validTo: to,
      validityEvidence: [...range.evidence, ...pageRange.evidence],
      filename: filenameFromUrl(pdfUrl),
    });
  }
  return items;
}

export const billaAdapter: LeafletRetailerAdapter = {
  retailerId: "billa",
  listingUrls: [LISTING_URL],
  needsLiveSelector: null,
  async discover(ctx: DiscoverContext): Promise<DiscoveredLeaflet[]> {
    const listing = await ctx.get(LISTING_URL, {
      headers: { accept: "text/html", "user-agent": "SetrikLeafletIngest/1.0" },
    });
    if (!listing.ok) throw new Error(`Billa listing HTTP ${listing.status}`);
    const listingHtml = await listing.text();
    const direct = parseBillaDetail(listingHtml, LISTING_URL);
    const details = parseBillaListing(listingHtml, LISTING_URL);
    const items: DiscoveredLeaflet[] = [...direct];
    const seen = new Set(items.map((item) => item.internalLeafletKey));
    for (const url of details) {
      const page = await ctx.get(url, {
        headers: { accept: "text/html", "user-agent": "SetrikLeafletIngest/1.0" },
      });
      if (!page.ok) continue;
      for (const item of parseBillaDetail(await page.text(), url)) {
        if (seen.has(item.internalLeafletKey)) continue;
        seen.add(item.internalLeafletKey);
        items.push(item);
      }
    }
    return items;
  },
};
