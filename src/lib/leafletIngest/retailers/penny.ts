import { absUrl, filenameFromUrl, sanitizeInternalKey } from "../html";
import type { DiscoverContext, DiscoveredLeaflet, LeafletRetailerAdapter } from "../types";
import { mergeValidity, parseCzechDateRange } from "../validity";

const LISTING_URL = "https://www.penny.cz/nabidky/letaky";
const REWE_DIR_RE =
  /https:\/\/files\.rewe\.co\.at\/PennyIntLeaflet\/CZ\/([^/"'\s]+)\/?/gi;

export function parsePennyListing(
  html: string,
  pageUrl = LISTING_URL,
): DiscoveredLeaflet[] {
  const items: DiscoveredLeaflet[] = [];
  const seen = new Set<string>();
  for (const match of html.matchAll(REWE_DIR_RE)) {
    const folder = match[1] ?? "";
    const sourceUrl = absUrl(match[0], pageUrl).replace(/\/?$/, "/");
    const around = html.slice(
      Math.max(0, (match.index ?? 0) - 400),
      (match.index ?? 0) + 400,
    );
    const yearHint = Number.parseInt(/(\d{4})/.exec(folder)?.[1] ?? "", 10);
    const folderRange = parseCzechDateRange(folder.replace(/_/g, "."), yearHint || null);
    const aroundRange = parseCzechDateRange(around, yearHint || null);
    const validity = mergeValidity(aroundRange, folderRange);
    const key = sanitizeInternalKey(folder);
    if (seen.has(key)) continue;
    seen.add(key);
    items.push({
      retailerId: "penny",
      title: `PENNY ${folder}`,
      sourceUrl,
      pdfUrl: null,
      internalLeafletKey: key,
      validFrom: validity.from,
      validTo: validity.to,
      validityEvidence: validity.evidence,
      filename: folder,
      notes: ["flippingbook-folder; resolve PDF from viewer HTML"],
    });
  }
  return items;
}

export function parsePennyViewer(html: string, viewerUrl: string): string | null {
  const pdfs = html.match(/https?:\/\/[^"'\\\s>]+\.pdf(?:\?[^"'\\\s]*)?/gi);
  if (pdfs?.[0]) return pdfs[0];
  const rel = html.match(/href=["']([^"']+\.pdf[^"']*)["']/i);
  if (rel?.[1]) return absUrl(rel[1], viewerUrl);
  return null;
}

const PDF_PROBES = [
  "files/publication.pdf",
  "publication.pdf",
  "files/assets/publication.pdf",
];

export const pennyAdapter: LeafletRetailerAdapter = {
  retailerId: "penny",
  listingUrls: [LISTING_URL],
  needsLiveSelector:
    "NEEDS_LIVE_SELECTOR: Penny listing embeds a FlippingBook folder (files.rewe.co.at), not a direct PDF. Viewer HTML is probed for .pdf; if missing, common publication.pdf paths are tried.",
  async discover(ctx: DiscoverContext): Promise<DiscoveredLeaflet[]> {
    const listing = await ctx.get(LISTING_URL, {
      headers: { accept: "text/html", "user-agent": "SetrikLeafletIngest/1.0" },
    });
    if (!listing.ok) throw new Error(`Penny listing HTTP ${listing.status}`);
    const discovered = parsePennyListing(await listing.text(), LISTING_URL);
    const out: DiscoveredLeaflet[] = [];
    for (const item of discovered) {
      let pdfUrl = item.pdfUrl;
      try {
        const viewer = await ctx.get(item.sourceUrl, {
          headers: { accept: "text/html", "user-agent": "SetrikLeafletIngest/1.0" },
        });
        if (viewer.ok) {
          pdfUrl = parsePennyViewer(await viewer.text(), item.sourceUrl) ?? pdfUrl;
        }
      } catch {
        // keep probing
      }
      if (!pdfUrl) {
        for (const probe of PDF_PROBES) {
          const candidate = absUrl(probe, item.sourceUrl);
          try {
            const head = await ctx.get(candidate, {
              headers: { "user-agent": "SetrikLeafletIngest/1.0" },
            });
            const type = head.contentType ?? "";
            if (head.ok && (type.includes("pdf") || candidate.endsWith(".pdf"))) {
              pdfUrl = candidate;
              break;
            }
          } catch {
            continue;
          }
        }
      }
      out.push({
        ...item,
        pdfUrl,
        filename: filenameFromUrl(pdfUrl || item.sourceUrl),
      });
    }
    return out;
  },
};
