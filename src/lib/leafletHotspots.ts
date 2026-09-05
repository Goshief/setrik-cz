import type { OfferRow } from "@/lib/offerDisplay";
import { slugifySegment } from "@/lib/offerSlug";

export type LeafletHotspot = {
  offerId: string;
  page: number;
  x: number;
  y: number;
  width: number;
  height: number;
  offerHref: string;
  compareHref: string;
  offer: OfferRow;
};

function number(value: unknown): number | null {
  const n = typeof value === "number" ? value : Number.parseFloat(String(value ?? ""));
  return Number.isFinite(n) ? n : null;
}

function parseBox(value: unknown): [number, number, number, number] | null {
  let input = value;
  if (typeof input === "string") {
    try { input = JSON.parse(input); } catch { return null; }
  }
  if (Array.isArray(input) && input.length >= 4) {
    const values = input.slice(0, 4).map(number);
    return values.every((v) => v != null) ? values as [number, number, number, number] : null;
  }
  if (input && typeof input === "object") {
    const r = input as Record<string, unknown>;
    const x = number(r.x ?? r.left ?? r.x0); const y = number(r.y ?? r.top ?? r.y0);
    const width = number(r.width ?? (number(r.x1) != null && x != null ? number(r.x1)! - x : null));
    const height = number(r.height ?? (number(r.y1) != null && y != null ? number(r.y1)! - y : null));
    if ([x, y, width, height].every((v) => v != null)) return [x!, y!, width!, height!];
  }
  return null;
}

function normalizedBox(candidate: Record<string, unknown>): [number, number, number, number] | null {
  const raw = parseBox(candidate.normalized_bbox ?? candidate.bbox ?? candidate.bounding_box ?? candidate.box ?? candidate.position);
  if (!raw) {
    const direct: [number | null, number | null, number | null, number | null] = [number(candidate.x), number(candidate.y), number(candidate.width), number(candidate.height)];
    if (direct.some((v) => v == null)) return null;
    return normalize(direct as [number, number, number, number], candidate);
  }
  return normalize(raw, candidate);
}

function normalize(box: [number, number, number, number], candidate: Record<string, unknown>): [number, number, number, number] | null {
  let [x, y, width, height] = box;
  if ([x, y, width, height].some((v) => !Number.isFinite(v) || v < 0)) return null;
  if (x <= 1 && y <= 1 && width <= 1 && height <= 1) {
    if (x + width > 1.02 || y + height > 1.02 || width <= 0 || height <= 0) return null;
    return [x, y, width, height];
  }
  const sourceWidth = number(candidate.page_width ?? candidate.source_width ?? candidate.image_width ?? candidate.width_px);
  const sourceHeight = number(candidate.page_height ?? candidate.source_height ?? candidate.image_height ?? candidate.height_px);
  if (!sourceWidth || !sourceHeight || sourceWidth <= 0 || sourceHeight <= 0) return null;
  x /= sourceWidth; width /= sourceWidth; y /= sourceHeight; height /= sourceHeight;
  if (x < 0 || y < 0 || width <= 0 || height <= 0 || x + width > 1.02 || y + height > 1.02) return null;
  return [x, y, width, height];
}

function pageNumber(candidate: Record<string, unknown>): number | null {
  const explicit = number(candidate.page_number ?? candidate.page);
  if (explicit != null && explicit >= 1) return Math.trunc(explicit);
  const index = number(candidate.page_index);
  if (index != null && index >= 0) return Math.trunc(index) + 1;
  return null;
}

export function buildLeafletHotspots(candidates: unknown[], offers: OfferRow[]): LeafletHotspot[] {
  const offersById = new Map(offers.map((offer) => [String(offer.id), offer]));
  const hotspots: LeafletHotspot[] = [];
  for (const raw of candidates) {
    if (!raw || typeof raw !== "object") continue;
    const candidate = raw as Record<string, unknown>;
    const offerId = String(candidate.approved_offer_id ?? candidate.offer_id ?? "").trim();
    const offer = offersById.get(offerId); if (!offer) continue;
    const page = pageNumber(candidate); const box = normalizedBox(candidate); if (!page || !box) continue;
    const name = String(offer.product_name ?? offer.extracted_name ?? offer.normalized_name ?? "nabidka");
    const slug = `${slugifySegment(name) || "nabidka"}-${offerId}`;
    const [x, y, width, height] = box;
    hotspots.push({ offerId, page, x, y, width, height, offerHref: `/nabidky/${encodeURIComponent(slug)}`, compareHref: `/hledani?q=${encodeURIComponent(name)}`, offer });
  }
  return hotspots;
}
