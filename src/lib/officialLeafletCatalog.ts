import { isActionLeaflet, leafletTitleValidity } from "@/lib/actionLeafletPolicy";
import { allowedCoverSource, allowedPdfSource, MAX_LEAFLET_PDF_BYTES } from "@/lib/leafletSourcePolicy";

export const OFFICIAL_LEAFLET_RETAILERS = ["albert", "billa", "globus", "kaufland", "lidl", "penny", "rossmann", "tesco", "teta"] as const;

export type OfficialLeafletDraft = {
  retailerId: string;
  internalLeafletKey: string;
  storagePath: string;
  filename: string;
  sourceUrl: string;
  coverUrl: string | null;
  validFrom: string;
  validTo: string;
};

const YMD_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
const DMY_RE = /^(\d{1,2})\.(\d{1,2})\.(\d{4})$/;

function validYmd(value: string): boolean {
  const match = YMD_RE.exec(value);
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
}

function isoDate(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const match = /^(\d{4}-\d{2}-\d{2})/.exec(value.trim());
  return match && validYmd(match[1]) ? match[1] : null;
}

function czechDate(value: string): string | null {
  const match = DMY_RE.exec(value.trim());
  if (!match) return null;
  const ymd = `${match[3]}-${match[2].padStart(2, "0")}-${match[1].padStart(2, "0")}`;
  return validYmd(ymd) ? ymd : null;
}

function text(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

function decodeJsonString(value: string): string {
  try {
    const decoded = JSON.parse(`"${value}"`) as unknown;
    return typeof decoded === "string" ? decoded : value;
  } catch {
    return value;
  }
}

function pdfFilename(title: string): string {
  const clean = title.replace(/[\\/:*?"<>|]+/g, " ").replace(/\s+/g, " ").trim();
  return `${clean || "letak"}.pdf`;
}

function storageId(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9-]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 80);
}

/** Only offers that are valid today belong in the active catalog. */
export function browsableValidity(
  todayYmd: string,
  _publicationFrom: string | null,
  offerFrom: string | null,
  offerTo: string | null,
): { validFrom: string; validTo: string } | null {
  if (!validYmd(todayYmd) || !offerTo || !validYmd(offerTo) || todayYmd > offerTo) return null;
  const from = offerFrom;
  if (!from || !validYmd(from) || from > todayYmd || from > offerTo) return null;
  return { validFrom: from, validTo: offerTo };
}

export function missingOfficialRetailers(retailerIds: Iterable<string>): string[] {
  const present = new Set(retailerIds);
  return OFFICIAL_LEAFLET_RETAILERS.filter((id) => !present.has(id));
}

function kauflandKind(sourceUrl: string): string {
  if (/hyper/i.test(sourceUrl)) return "hypermarket";
  if (/wrapper/i.test(sourceUrl)) return "další nabídka";
  return "akční leták";
}

function draftFromPdf(input: {
  retailerId: string;
  id: string;
  title: string;
  pdfUrl: string;
  coverUrl: string | null;
  validFrom: string;
  validTo: string;
  fileBytes?: number | null;
}): OfficialLeafletDraft | null {
  const source = allowedPdfSource(input.pdfUrl);
  if (!source) return null;
  if (input.fileBytes != null && input.fileBytes > MAX_LEAFLET_PDF_BYTES) return null;
  const id = storageId(input.id);
  if (!id) return null;
  const cover = input.coverUrl && allowedCoverSource(input.coverUrl) ? input.coverUrl : null;
  return {
    retailerId: input.retailerId,
    internalLeafletKey: `${input.retailerId}:${id}`,
    storagePath: `${input.retailerId}/${id}.pdf`,
    filename: pdfFilename(input.title),
    sourceUrl: source.toString(),
    coverUrl: cover,
    validFrom: input.validFrom,
    validTo: input.validTo,
  };
}

function collectSchwarzFlyers(payload: unknown): Record<string, unknown>[] {
  const found: Record<string, unknown>[] = [];
  const walk = (node: unknown): void => {
    if (!node) return;
    if (Array.isArray(node)) {
      node.forEach(walk);
      return;
    }
    if (typeof node !== "object") return;
    const row = node as Record<string, unknown>;
    if (text(row.pdfUrl) || text(row.hiResPdfUrl)) found.push(row);
    else Object.values(row).forEach(walk);
  };
  walk(payload);
  return found;
}

export function parseSchwarzOverview(retailerId: "lidl" | "kaufland", payload: unknown, todayYmd: string): OfficialLeafletDraft[] {
  const seen = new Set<string>();
  const items: OfficialLeafletDraft[] = [];
  for (const flyer of collectSchwarzFlyers(payload)) {
    if (flyer.isActive === false) continue;
    const id = text(flyer.id);
    const pdfUrl = text(flyer.pdfUrl) || text(flyer.hiResPdfUrl);
    const pageUrl = text(flyer.flyerUrlAbsolute);
    const name = text(flyer.name);
    const title = text(flyer.title);
    const label = retailerId === "kaufland"
      ? `Kaufland ${kauflandKind(pageUrl)} ${title}`.trim()
      : [name, title].filter(Boolean).join(" ").trim();
    if (!isActionLeaflet(retailerId, label)) continue;
    const titleValidity = leafletTitleValidity(label);
    const validity = browsableValidity(
      todayYmd,
      isoDate(flyer.startDate),
      titleValidity?.validFrom ?? isoDate(flyer.offerStartDate),
      titleValidity?.validTo ?? isoDate(flyer.offerEndDate),
    );
    if (!validity) continue;
    const fileSize = Number(flyer.fileSize);
    const draft = draftFromPdf({
      retailerId,
      id,
      title: label || `${retailerId} leták`,
      pdfUrl,
      coverUrl: text(flyer.publicThumbnail) || text(flyer.thumbnailUrl) || null,
      validFrom: validity.validFrom,
      validTo: validity.validTo,
      fileBytes: Number.isFinite(fileSize) ? fileSize : null,
    });
    if (!draft || seen.has(draft.internalLeafletKey)) continue;
    seen.add(draft.internalLeafletKey);
    items.push(draft);
  }
  return items;
}

const ALBERT_LEAFLET_RE = /"Leaflet:(\d+)":\{"__typename":"Leaflet","id":"\d+","isDefault":(true|false),"validityStartDateFormatted":"(\d{2}\.\d{2}\.\d{4})","validityEndDateFormatted":"(\d{2}\.\d{2}\.\d{4})","validityEndDate":"[^"]*","title":"([^"]*)","locationType":"(HYPERMARKET|SUPERMARKET)","viewUrl":"[^"]*","imageUrl":"([^"]*)","downloadUrl":"([^"]*)"/g;

export function parseAlbertLeaflets(html: string, todayYmd: string): OfficialLeafletDraft[] {
  const seen = new Set<string>();
  const items: OfficialLeafletDraft[] = [];
  for (const match of html.matchAll(ALBERT_LEAFLET_RE)) {
    const [, id, isDefault, fromRaw, toRaw, , locationType, imageRaw, downloadRaw] = match;
    if (!id || isDefault !== "true") continue;
    const validity = browsableValidity(todayYmd, czechDate(fromRaw ?? ""), czechDate(fromRaw ?? ""), czechDate(toRaw ?? ""));
    if (!validity) continue;
    const label = locationType === "HYPERMARKET" ? "Albert hypermarket" : "Albert supermarket";
    const draft = draftFromPdf({
      retailerId: "albert",
      id,
      title: `${label} ${fromRaw}–${toRaw}`,
      pdfUrl: decodeJsonString(downloadRaw ?? ""),
      coverUrl: decodeJsonString(imageRaw ?? ""),
      validFrom: validity.validFrom,
      validTo: validity.validTo,
    });
    if (!draft || seen.has(draft.internalLeafletKey)) continue;
    seen.add(draft.internalLeafletKey);
    items.push(draft);
  }
  return items;
}

