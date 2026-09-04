import { filenameFromUrl, sanitizeInternalKey } from "../html";
import type { DiscoverContext, DiscoveredLeaflet, LeafletRetailerAdapter } from "../types";
import { parseCzechDateRange, parseIsoDate } from "../validity";

type AlbertLeaflet = {
  id?: unknown;
  title?: unknown;
  downloadUrl?: unknown;
  viewUrl?: unknown;
  validityStartDateFormatted?: unknown;
  validityEndDateFormatted?: unknown;
  locationType?: unknown;
  documentType?: unknown;
};

function asRecord(value: unknown): Record<string, unknown> | null {
  return typeof value === "object" && value != null
    ? (value as Record<string, unknown>)
    : null;
}

function collectAlbertLeaflets(node: unknown, acc: AlbertLeaflet[]): void {
  if (!node) return;
  if (Array.isArray(node)) {
    node.forEach((item) => collectAlbertLeaflets(item, acc));
    return;
  }
  const row = asRecord(node);
  if (!row) return;
  if (row.__typename === "Leaflet" || row.downloadUrl || row.viewUrl) {
    if (row.downloadUrl || row.viewUrl) acc.push(row as AlbertLeaflet);
  }
  for (const value of Object.values(row)) collectAlbertLeaflets(value, acc);
}

export function parseAlbertListing(html: string): DiscoveredLeaflet[] {
  const items: DiscoveredLeaflet[] = [];
  const seen = new Set<string>();

  const next = html.match(
    /<script id="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/,
  );
  if (next?.[1]) {
    try {
      const payload = JSON.parse(next[1]) as unknown;
      const leaflets: AlbertLeaflet[] = [];
      collectAlbertLeaflets(payload, leaflets);
      for (const leaflet of leaflets) {
        const pdfUrl =
          typeof leaflet.downloadUrl === "string" ? leaflet.downloadUrl : null;
        const viewUrl =
          typeof leaflet.viewUrl === "string" ? leaflet.viewUrl : pdfUrl;
        const id = String(leaflet.id ?? "").trim();
        if (!pdfUrl && !viewUrl) continue;
        const key = sanitizeInternalKey(
          id || filenameFromUrl(pdfUrl || viewUrl || "") || "albert",
        );
        if (seen.has(key)) continue;
        seen.add(key);
        const start = parseCzechDateRange(String(leaflet.validityStartDateFormatted ?? ""));
        const end = parseCzechDateRange(String(leaflet.validityEndDateFormatted ?? ""));
        const from =
          parseIsoDate(String(leaflet.validityStartDateFormatted ?? "")) ??
          start.from ??
          start.to;
        const to =
          parseIsoDate(String(leaflet.validityEndDateFormatted ?? "")) ??
          end.to ??
          end.from;
        const titleBits = [
          typeof leaflet.title === "string" ? leaflet.title : "",
          typeof leaflet.locationType === "string" ? leaflet.locationType : "",
        ].filter(Boolean);
        items.push({
          retailerId: "albert",
          title: titleBits.join(" ") || "Albert leták",
          sourceUrl: viewUrl || pdfUrl || "",
          pdfUrl,
          internalLeafletKey: key,
          validFrom: from,
          validTo: to,
          validityEvidence: [
            from ? `validityStartDateFormatted=${leaflet.validityStartDateFormatted}` : "",
            to ? `validityEndDateFormatted=${leaflet.validityEndDateFormatted}` : "",
          ].filter(Boolean),
          filename: filenameFromUrl(pdfUrl || ""),
        });
      }
    } catch {
      // fall through to HTML pdf scan
    }
  }

  if (items.length > 0) return items;

  const pdfRe =
    /https:\/\/view\.publitas\.com\/[^"'\\\s]+?\.pdf(?:\?[^"'\\\s]*)?/gi;
  for (const match of html.matchAll(pdfRe)) {
    const pdfUrl = match[0].replace(/&amp;/g, "&");
    const key = sanitizeInternalKey(filenameFromUrl(pdfUrl) || pdfUrl);
    if (seen.has(key)) continue;
    seen.add(key);
    const decoded = decodeURIComponent(pdfUrl);
    const range = parseCzechDateRange(decoded);
    items.push({
      retailerId: "albert",
      title: filenameFromUrl(pdfUrl)?.replace(/\.pdf$/i, "") || "Albert leták",
      sourceUrl: pdfUrl,
      pdfUrl,
      internalLeafletKey: key,
      validFrom: range.from,
      validTo: range.to,
      validityEvidence: range.evidence,
      filename: filenameFromUrl(pdfUrl),
    });
  }
  return items;
}

export const albertAdapter: LeafletRetailerAdapter = {
  retailerId: "albert",
  listingUrls: ["https://www.albert.cz/aktualni-letaky"],
  needsLiveSelector: null,
  async discover(ctx: DiscoverContext): Promise<DiscoveredLeaflet[]> {
    const response = await ctx.get(this.listingUrls[0]!, {
      headers: { accept: "text/html", "user-agent": "SetrikLeafletIngest/1.0" },
    });
    if (!response.ok) {
      throw new Error(`Albert listing HTTP ${response.status}`);
    }
    return parseAlbertListing(await response.text());
  },
};
