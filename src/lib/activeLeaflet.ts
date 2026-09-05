import { formatDateCs, parseOfferDateYmd } from "@/lib/offerDisplay";
import { formatStoreDisplayName } from "@/lib/storeDisplayName";

export const ACTIVE_LEAFLET_HOME_LIMIT = 8;
export const ACTIVE_LEAFLET_READ_LIMIT = 200;
export const ACTIVE_LEAFLETS_API_PATH = "/api/letaky";
export const LEAFLET_CATALOG_PATH = "/letaky";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const YMD_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

export type LeafletMimeKind = "pdf" | "image" | "unknown";
export type ActiveLeaflet = {
  id: string;
  retailerId: string;
  retailerName: string;
  title: string;
  validFrom: string;
  validTo: string;
  validLabel: string;
  pageCount: number | null;
  coverHref: string | null;
  href: string;
  sourceUrl: string | null;
  mimeKind: LeafletMimeKind;
  hasStoredDocument: boolean;
};

type ActiveLeafletDocument = ActiveLeaflet & { createdAt: string | null };

export function isLeafletDocumentId(value: string | null | undefined): boolean {
  return typeof value === "string" && UUID_RE.test(value.trim());
}
export function leafletDetailPath(id: string): string { return `/letaky/${encodeURIComponent(id)}`; }
export function leafletFileApiPath(id: string): string { return `/api/letaky/${encodeURIComponent(id)}/file`; }
export function leafletCoverApiPath(id: string): string { return `/api/letaky/${encodeURIComponent(id)}/cover`; }

function validYmd(value: string): boolean {
  const match = YMD_RE.exec(value);
  if (!match) return false;
  const [y,m,d] = [Number(match[1]), Number(match[2]), Number(match[3])];
  const dt = new Date(Date.UTC(y,m-1,d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m-1 && dt.getUTCDate() === d;
}
function mimeKind(filename: string | null, sourceUrl: string | null): LeafletMimeKind {
  const v = `${filename ?? ""} ${sourceUrl ?? ""}`.toLowerCase();
  if (/\.pdf(?:\b|[?#])/.test(v)) return "pdf";
  if (/\.(png|jpe?g|webp|gif|avif)(?:\b|[?#])/.test(v)) return "image";
  return "unknown";
}
function buildTitle(retailerName: string, filename: string | null, validFrom: string, validTo: string): string {
  const raw = (filename ?? "").replace(/\.[a-z0-9]+$/i, "").replace(/[_-]+/g, " ").trim();
  return raw || `${retailerName}: akční leták ${formatDateCs(validFrom)}–${formatDateCs(validTo)}`;
}

export function parseActiveLeaflet(raw: unknown, todayYmd: string): ActiveLeafletDocument | null {
  if (!raw || typeof raw !== "object") return null;
  const row = raw as Record<string, unknown>;
  const id = String(row.id ?? "").trim();
  if (!isLeafletDocumentId(id)) return null;
  const retailerId = String(row.retailer_id ?? "").trim().toLowerCase();
  if (!retailerId) return null;
  const validFrom = parseOfferDateYmd(row.valid_from);
  const validTo = parseOfferDateYmd(row.valid_to);
  if (!validFrom || !validTo || !validYmd(validFrom) || !validYmd(validTo) || validFrom > validTo) return null;
  if (!validYmd(todayYmd) || todayYmd < validFrom || todayYmd > validTo) return null;
  const filename = typeof row.filename === "string" && row.filename.trim() ? row.filename.trim() : null;
  const sourceUrl = typeof row.source_url === "string" && /^https?:\/\//i.test(row.source_url) ? row.source_url : null;
  const hasStoredDocument = row.has_stored_document === true;
  const retailerName = formatStoreDisplayName(retailerId);
  const pageCount = Number.isFinite(Number(row.page_count)) && Number(row.page_count) > 0 ? Math.trunc(Number(row.page_count)) : null;
  return {
    id,
    retailerId,
    retailerName,
    title: buildTitle(retailerName, filename, validFrom, validTo),
    validFrom,
    validTo,
    validLabel: `${formatDateCs(validFrom)}–${formatDateCs(validTo)}`,
    pageCount,
    coverHref: hasStoredDocument ? leafletCoverApiPath(id) : null,
    href: leafletDetailPath(id),
    sourceUrl,
    mimeKind: mimeKind(filename, sourceUrl),
    hasStoredDocument,
    createdAt: typeof row.created_at === "string" ? row.created_at : null,
  };
}

export function resolveActiveLeaflets(rows: unknown[], todayYmd: string, limit = ACTIVE_LEAFLET_READ_LIMIT): ActiveLeaflet[] {
  const docs = rows.map((row) => parseActiveLeaflet(row, todayYmd)).filter((row): row is ActiveLeafletDocument => row != null);
  docs.sort((a,b) => (b.createdAt ?? "").localeCompare(a.createdAt ?? ""));
  const seen = new Set<string>();
  const result: ActiveLeaflet[] = [];
  for (const doc of docs) {
    const key = `${doc.retailerId}:${doc.validFrom}:${doc.validTo}:${doc.sourceUrl ?? doc.id}`;
    if (seen.has(key)) continue;
    seen.add(key);
    const { createdAt: _createdAt, ...publicDoc } = doc;
    result.push(publicDoc);
    if (result.length >= Math.max(0, limit)) break;
  }
  return result;
}
