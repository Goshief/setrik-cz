import { filenameFromUrl, sanitizeInternalKey } from "../html";
import { parseSchwarzOverviewJson } from "../schwarz";
import type { DiscoverContext, DiscoveredLeaflet, LeafletRetailerAdapter } from "../types";
import { parseCzechDateRange } from "../validity";

export const SCHWARZ_OVERVIEW_URL = "https://endpoints.leaflets.schwarz/v4/overview";
async function readJson(ctx: DiscoverContext, url: string): Promise<unknown> {
  const response = await ctx.get(url, { headers: { accept: "application/json", "user-agent": "SetrikLeafletIngest/1.0" } });
  if (!response.ok) throw new Error(`Schwarz overview HTTP ${response.status} for ${url}`);
  return JSON.parse(await response.text()) as unknown;
}
export const lidlAdapter: LeafletRetailerAdapter = {
  retailerId: "lidl",
  listingUrls: [`${SCHWARZ_OVERVIEW_URL}?client_locale=lidl/cs-CZ&region_id=0`, "https://www.lidl.cz/c/akcni-letak/s10008644"],
  needsLiveSelector: null,
  async discover(ctx) { return parseSchwarzOverviewJson("lidl", await readJson(ctx, this.listingUrls[0]!)); },
};
export const KAUFLAND_DEFAULT_STORE_ID = "1000";
export const kauflandAdapter: LeafletRetailerAdapter = {
  retailerId: "kaufland",
  listingUrls: [`${SCHWARZ_OVERVIEW_URL}?client_locale=kaufland/cs-CZ&store_id=${KAUFLAND_DEFAULT_STORE_ID}`],
  needsLiveSelector: "Kaufland overview is store-scoped; override extras.storeId for regional variants.",
  async discover(ctx) {
    const storeId = ctx.extras?.storeId || KAUFLAND_DEFAULT_STORE_ID;
    const discovered = parseSchwarzOverviewJson("kaufland", await readJson(ctx, `${SCHWARZ_OVERVIEW_URL}?client_locale=kaufland/cs-CZ&store_id=${encodeURIComponent(storeId)}`));
    return discovered.map((item) => ({
      ...item,
      regionKey: storeId,
      internalLeafletKey: sanitizeInternalKey(`${storeId}-${item.internalLeafletKey}`),
      notes: [...(item.notes ?? []), `kaufland-store=${storeId}`],
    }));
  },
};
export function parseSchwarzOverviewHtml(retailerId: string, html: string, pageUrl: string): DiscoveredLeaflet[] {
  const items: DiscoveredLeaflet[] = [];
  const cardRe = /<a\b[^>]*class="[^"]*\bflyer\b[^"]*"[^>]*>([\s\S]*?)<\/a>/gi;
  for (const match of html.matchAll(cardRe)) {
    const tag = match[0]; const inner = match[1] ?? ""; const href = /href="([^"]+)"/i.exec(tag)?.[1]; const id = /id="flyer-([^"]+)"/i.exec(tag)?.[1];
    const name = /class="flyer__name">\s*([^<]+)/i.exec(inner)?.[1]?.trim() ?? ""; const title = /class="flyer__title">\s*([^<]+)/i.exec(inner)?.[1]?.trim() ?? "";
    if (!href && !id) continue;
    const range = parseCzechDateRange(title); const sourceUrl = href ? new URL(href, pageUrl).toString() : pageUrl;
    items.push({ retailerId, title: [name, title].filter(Boolean).join(" ").trim() || `${retailerId} leták`, sourceUrl, pdfUrl: null, internalLeafletKey: sanitizeInternalKey(id || filenameFromUrl(sourceUrl) || `${name}-${title}`), validFrom: range.from, validTo: range.to, validityEvidence: range.evidence, filename: null, notes: ["html-overview-has-no-pdf"] });
  }
  return items;
}
