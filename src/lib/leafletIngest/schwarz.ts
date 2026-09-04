import { filenameFromUrl, sanitizeInternalKey } from "./html";
import type { DiscoveredLeaflet } from "./types";
import { mergeValidity, parseCzechDateRange, parseIsoDate } from "./validity";

export type SchwarzFlyer = {
  id?: unknown;
  name?: unknown;
  title?: unknown;
  pdfUrl?: unknown;
  hiResPdfUrl?: unknown;
  offerStartDate?: unknown;
  offerEndDate?: unknown;
  startDate?: unknown;
  endDate?: unknown;
  status?: unknown;
  flyerUrlAbsolute?: unknown;
};

function text(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

export function collectSchwarzFlyers(payload: unknown): SchwarzFlyer[] {
  const found: SchwarzFlyer[] = [];
  const walk = (node: unknown): void => {
    if (!node) return;
    if (Array.isArray(node)) {
      node.forEach(walk);
      return;
    }
    if (typeof node !== "object") return;
    const row = node as Record<string, unknown>;
    const pdf = text(row.pdfUrl) || text(row.hiResPdfUrl);
    const href = text(row.flyerUrlAbsolute);
    if (pdf || href) {
      found.push(row as SchwarzFlyer);
    }
    for (const value of Object.values(row)) walk(value);
  };
  walk(payload);
  return found;
}

export function discoveredFromSchwarzFlyer(
  retailerId: string,
  flyer: SchwarzFlyer,
): DiscoveredLeaflet | null {
  const pdfUrl = text(flyer.pdfUrl) || text(flyer.hiResPdfUrl) || null;
  const sourceUrl = text(flyer.flyerUrlAbsolute) || pdfUrl;
  const id = text(flyer.id);
  if (!sourceUrl && !pdfUrl) return null;

  const titleText = [text(flyer.name), text(flyer.title)].filter(Boolean).join(" ");
  const titleRange = parseCzechDateRange(text(flyer.title) || titleText);
  const offerFrom = parseIsoDate(text(flyer.offerStartDate) || text(flyer.startDate));
  const offerTo = parseIsoDate(text(flyer.offerEndDate) || text(flyer.endDate));
  const jsonValidity = {
    from: offerFrom,
    to: offerTo,
    evidence: [
      offerFrom ? `json.offerStartDate=${offerFrom}` : "",
      offerTo ? `json.offerEndDate=${offerTo}` : "",
    ].filter(Boolean),
  };
  const validity = mergeValidity(jsonValidity, titleRange);

  const key = sanitizeInternalKey(id || filenameFromUrl(pdfUrl || sourceUrl || "") || titleText);
  return {
    retailerId,
    title: titleText || `${retailerId} leták`,
    sourceUrl: sourceUrl || pdfUrl || "",
    pdfUrl,
    internalLeafletKey: key,
    validFrom: validity.from,
    validTo: validity.to,
    validityEvidence: validity.evidence,
    filename: filenameFromUrl(pdfUrl || sourceUrl || ""),
  };
}

export function parseSchwarzOverviewJson(
  retailerId: string,
  payload: unknown,
): DiscoveredLeaflet[] {
  const seen = new Set<string>();
  const items: DiscoveredLeaflet[] = [];
  for (const flyer of collectSchwarzFlyers(payload)) {
    const discovered = discoveredFromSchwarzFlyer(retailerId, flyer);
    if (!discovered) continue;
    if (seen.has(discovered.internalLeafletKey)) continue;
    seen.add(discovered.internalLeafletKey);
    items.push(discovered);
  }
  return items;
}
