import { absUrl, sanitizeInternalKey } from "../html";
import type { DiscoverContext, DiscoveredLeaflet, LeafletRetailerAdapter } from "../types";
import { mergeValidity, parseCzechDateRange } from "../validity";

const LISTING_URL = "https://www.globus.cz/globus/letaky";

export function parseGlobusListing(
  html: string,
  pageUrl = LISTING_URL,
): DiscoveredLeaflet[] {
  const items: DiscoveredLeaflet[] = [];
  const seen = new Set<string>();
  const cardRe =
    /<div class="flex flex-col items-center group" role="listitem">([\s\S]*?)<\/div><\/div><\/div><\/div>/g;
  const blocks =
    html.match(cardRe) ??
    splitGlobusCards(html);

  for (const block of blocks) {
    const validityText =
      /Platn[ýy][^<]{0,80}/i.exec(block)?.[0] ?? "";
    const href =
      /href="(\/globus\/letaky\/[^"]+)"/i.exec(block)?.[1] ??
      /href="(https:\/\/www\.globus\.cz\/globus\/letaky\/[^"]+)"/i.exec(block)?.[1];
    const download =
      /aria-label="Stáhnout leták"[^>]*href="([^"]+)"|href="(https:\/\/gapi\.globus\.cz\/OnlineAsset\/[^"]+)"[^>]*download/i.exec(
        block,
      );
    const pdfUrl = download?.[1] || download?.[2] || null;
    if (!href && !pdfUrl) continue;

    const sourceUrl = absUrl(href || pageUrl, pageUrl);
    const slug = sourceUrl.split("/").pop() || "";
    const slugRange = parseCzechDateRange(slug.replace(/akcni-letak-/i, "").replace(/-/g, "."));
    const labelRange = parseCzechDateRange(validityText);
    const validity = mergeValidity(labelRange, slugRange);
    const assetId = pdfUrl?.match(/assetID=([0-9a-f-]+)/i)?.[1];
    const key = sanitizeInternalKey(assetId || slug || sourceUrl);
    if (seen.has(key)) continue;
    seen.add(key);
    items.push({
      retailerId: "globus",
      title: slug.replace(/-/g, " ") || "Globus leták",
      sourceUrl,
      pdfUrl,
      internalLeafletKey: key,
      validFrom: validity.from,
      validTo: validity.to,
      validityEvidence: validity.evidence,
      filename: slug ? `${slug}.pdf` : null,
    });
  }
  return items;
}

function splitGlobusCards(html: string): string[] {
  const parts = html.split('role="listitem"');
  return parts.slice(1).map((part) => `role="listitem"${part.slice(0, 2500)}`);
}

export const globusAdapter: LeafletRetailerAdapter = {
  retailerId: "globus",
  listingUrls: [LISTING_URL],
  needsLiveSelector: null,
  async discover(ctx: DiscoverContext): Promise<DiscoveredLeaflet[]> {
    const response = await ctx.get(LISTING_URL, {
      headers: { accept: "text/html", "user-agent": "SetrikLeafletIngest/1.0" },
    });
    if (!response.ok) throw new Error(`Globus listing HTTP ${response.status}`);
    return parseGlobusListing(await response.text(), LISTING_URL);
  },
};
