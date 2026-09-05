import { filenameFromUrl, sanitizeInternalKey } from "../html";
import { parseSchwarzOverviewJson } from "../schwarz";
import type { DiscoverContext, DiscoveredLeaflet, LeafletRetailerAdapter } from "../types";
import { parseCzechDateRange } from "../validity";

export const SCHWARZ_OVERVIEW_URL = "https://endpoints.leaflets.schwarz/v4/overview";

async function readJson(ctx: DiscoverContext, url: string): Promise<unknown> {
  const response = await ctx.get(url, {
    headers: { accept: "application/json", "user-agent": "SetrikLeafletIngest/1.0" },
  });
  if (!response.ok) {
    throw new Error(`Schwarz overview HTTP ${response.status} for ${url}`);
  }
  return JSON.parse(await response.text()) as unknown;
}

export const lidlAdapter: LeafletRetailerAdapter = {
  retailerId: "lidl",
  listingUrls: [
    `${SCHWARZ_OVERVIEW_URL}?client_locale=lidl/cs-CZ&region_id=0`,
    "https://www.lidl.cz/c/akcni-letak/s10008644",
  ],
  needsLiveSelector: null,
  async discover(ctx: DiscoverContext): Promise<DiscoveredLeaflet[]> {
    const json = await readJson(ctx, this.listingUrls[0]!);
    return parseSchwarzOverviewJson("lidl", json);
  },
};

/**
 * Kaufland leaflets are store-scoped on Schwarz (`store_id` required).
 * Default store 1000 is a CZ hyper used to fetch the current national
 * variants (weekly + catalogs). Pass extras.storeId to override.
 */
export const KAUFLAND_DEFAULT_STORE_ID = "1000";

export const kauflandAdapter: LeafletRetailerAdapter = {
  retailerId: "kaufland",
  listingUrls: [
    `${SCHWARZ_OVERVIEW_URL}?client_locale=kaufland/cs-CZ&store_id=${KAUFLAND_DEFAULT_STORE_ID}`,
  ],
  needsLiveSelector:
    "NEEDS_LIVE_SELECTOR: kaufland.cz listing HTML is bot-blocked (403). Ingest uses Schwarz overview JSON with store_id (default 1000). Regional extras differ by store; override extras.storeId.",
  async discover(ctx: DiscoverContext): Promise<DiscoveredLeaflet[]> {
    const storeId = ctx.extras?.storeId || KAUFLAND_DEFAULT_STORE_ID;
    const url = `${SCHWARZ_OVERVIEW_URL}?client_locale=kaufland/cs-CZ&store_id=${encodeURIComponent(storeId)}`;
    const json = await readJson(ctx, url);
    return parseSchwarzOverviewJson("kaufland", json);
  },
};

/** HTML fallback for the ESI overview widget (Lidl/Kaufland listing pages). */
export function parseSchwarzOverviewHtml(
  retailerId: string,
  html: string,
  pageUrl: string,
): DiscoveredLeaflet[] {
  const items: DiscoveredLeaflet[] = [];
  const cardRe =
    /<a\b[^>]*class="[^"]*\bflyer\b[^"]*"[^>]*>([\s\S]*?)<\/a>/gi;
  for (const match of html.matchAll(cardRe)) {
    const tag = match[0];
    const inner = match[1] ?? "";
    const href = /href="([^"]+)"/i.exec(tag)?.[1];
    const id = /id="flyer-([^"]+)"/i.exec(tag)?.[1];
    const name = /class="flyer__name">\s*([^<]+)/i.exec(inner)?.[1]?.trim() ?? "";
    const title = /class="flyer__title">\s*([^<]+)/i.exec(inner)?.[1]?.trim() ?? "";
    if (!href && !id) continue;
    const range = parseCzechDateRange(title);
    const sourceUrl = href ? new URL(href, pageUrl).toString() : pageUrl;
    const key = sanitizeInternalKey(id || filenameFromUrl(sourceUrl) || `${name}-${title}`);
    items.push({
      retailerId,
      title: [name, title].filter(Boolean).join(" ").trim() || `${retailerId} leták`,
      sourceUrl,
      pdfUrl: null,
      internalLeafletKey: key,
      validFrom: range.from,
      validTo: range.to,
      validityEvidence: range.evidence,
      filename: null,
      notes: ["html-overview-has-no-pdf; fetch Schwarz flyer JSON by identifier"],
    });
  }
  return items;
}
