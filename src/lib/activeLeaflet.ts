import { formatDateCs, parseOfferDateYmd } from "@/lib/offerDisplay";
import { formatStoreDisplayName } from "@/lib/storeDisplayName";

export const ACTIVE_LEAFLET_HOME_LIMIT = 8;
export const ACTIVE_LEAFLET_READ_LIMIT = 200;
export const ACTIVE_LEAFLETS_REVALIDATE_SECONDS = 900;

export const ACTIVE_LEAFLETS_API_PATH = "/api/letaky";
export const LEAFLET_CATALOG_PATH = "/letaky";

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const YMD_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

const FAILED_PROCESSING = new Set([
  "failed",
  "error",
  "rejected",
  "cancelled",
  "canceled",
]);

export type LeafletMimeKind = "pdf" | "image" | "unknown";

/** Server-only row. Storage internals must never be serialized to the browser. */
export type ActiveLeafletDocument = {
  id: string;
  retailerId: string;
  retailerName: string;
  title: string;
  validFrom: string;
  validTo: string;
  sourceUrl: string | null;
  internalLeafletKey: string | null;
  createdAt: string | null;
  storageBucket: string | null;
  storagePath: string | null;
  hasStoredDocumentHint: boolean;
  pageCount: number | null;
  filename: string | null;
  processingStatus: string | null;
  mimeKind: LeafletMimeKind;
};

/** Public DTO shared by homepage, /letaky and later /api/letaky. */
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

export function isLeafletDocumentId(value: string | null | undefined): boolean {
  return typeof value === "string" && UUID_RE.test(value.trim());
}

export function leafletDetailPath(id: string): string {
  return `${LEAFLET_CATALOG_PATH}/${encodeURIComponent(id)}`;
}

export function leafletFileApiPath(id: string): string {
  return `/api/letaky/${encodeURIComponent(id)}/file`;
}

export function leafletCoverApiPath(id: string): string {
  return `/api/letaky/${encodeURIComponent(id)}/cover`;
}

export function leafletValidityLabel(validFrom: string, validTo: string): string {
  return `${formatDateCs(validFrom)}–${formatDateCs(validTo)}`;
}

export function isHttpUrl(value: string | null | undefined): value is string {
  if (!value) return false;
  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:";
  } catch {
    return false;
  }
}

function mimeKindFrom(value: string | null): LeafletMimeKind | null {
  if (!value) return null;
  const haystack = value.toLowerCase();
  if (/\.pdf(?:$|[?#])/.test(haystack) || haystack.includes("application/pdf")) {
    return "pdf";
  }
  if (/\.(?:avif|gif|jpe?g|png|webp)(?:$|[?#])/.test(haystack)) {
    return "image";
  }
  return null;
}

export function inferLeafletMimeKind(
  filename: string | null,
  storagePath: string | null,
  sourceUrl: string | null,
): LeafletMimeKind {
  return (
    mimeKindFrom(storagePath) ??
    mimeKindFrom(filename) ??
    mimeKindFrom(sourceUrl) ??
    "unknown"
  );
}

function text(value: unknown): string {
  return typeof value === "string" ? value.trim() : value == null ? "" : String(value).trim();
}

function intOrNull(value: unknown): number | null {
  const n = typeof value === "number" ? value : Number.parseInt(text(value), 10);
  return Number.isFinite(n) && n > 0 ? Math.trunc(n) : null;
}

function bool(value: unknown): boolean {
  if (value === true) return true;
  if (value === false || value == null) return false;
  const normalized = text(value).toLowerCase();
  return normalized === "true" || normalized === "t" || normalized === "1";
}

export function isValidLeafletYmd(value: string): boolean {
  const match = YMD_RE.exec(value);
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return false;
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

export function hasPublishableLeafletValidity(validFrom: string, validTo: string): boolean {
  return isValidLeafletYmd(validFrom) && isValidLeafletYmd(validTo) && validFrom <= validTo;
}

export function leafletDedupeKey(
  doc: Pick<
    ActiveLeafletDocument,
    "retailerId" | "validFrom" | "validTo" | "sourceUrl" | "internalLeafletKey" | "storagePath"
  >,
): string {
  const source = doc.internalLeafletKey || doc.sourceUrl || doc.storagePath || "";
  return [doc.retailerId, doc.validFrom, doc.validTo, source].join("::");
}

export function isCurrentlyValidLeaflet(
  validFrom: string,
  validTo: string,
  todayYmd: string,
): boolean {
  return (
    hasPublishableLeafletValidity(validFrom, validTo) &&
    isValidLeafletYmd(todayYmd) &&
    validFrom <= todayYmd &&
    validTo >= todayYmd
  );
}

export function isFailedLeafletProcessing(status: string | null): boolean {
  if (!status) return false;
  return FAILED_PROCESSING.has(status.trim().toLowerCase());
}

export function buildLeafletTitle(
  retailerName: string,
  filename: string | null,
  validFrom: string,
  validTo: string,
): string {
  const raw = (filename ?? "").replace(/\.[a-z0-9]+$/i, "").replace(/[_-]+/g, " ").trim();
  if (raw && !/^[0-9a-f]{8,}$/i.test(raw.replace(/\s+/g, ""))) {
    return raw;
  }
  return `${retailerName}: akční leták ${leafletValidityLabel(validFrom, validTo)}`;
}

export function parseActiveLeafletDocument(raw: unknown): ActiveLeafletDocument | null {
  if (typeof raw !== "object" || raw == null) return null;
  const row = raw as Record<string, unknown>;
  const id = text(row.id);
  if (!isLeafletDocumentId(id)) return null;

  const retailerId = text(row.retailer_id ?? row.store_id).toLowerCase();
  if (!retailerId) return null;

  const validFrom = parseOfferDateYmd(row.valid_from);
  const validTo = parseOfferDateYmd(row.valid_to);
  if (!validFrom || !validTo || !hasPublishableLeafletValidity(validFrom, validTo)) return null;

  const sourceCandidate = text(row.source_url);
  const sourceUrl = isHttpUrl(sourceCandidate) ? sourceCandidate : null;
  const filename = text(row.filename) || null;
  const storageBucket = text(row.storage_bucket) || null;
  const storagePath = text(row.storage_path) || null;
  const retailerName = formatStoreDisplayName(retailerId);
  const title = buildLeafletTitle(retailerName, filename, validFrom, validTo);

  return {
    id,
    retailerId,
    retailerName,
    title,
    validFrom,
    validTo,
    sourceUrl,
    internalLeafletKey: text(row.internal_leaflet_key) || null,
    createdAt: text(row.created_at) || null,
    storageBucket,
    storagePath,
    hasStoredDocumentHint: bool(row.has_stored_document),
    pageCount: intOrNull(row.page_count),
    filename,
    processingStatus: text(row.processing_status) || null,
    mimeKind: inferLeafletMimeKind(filename, storagePath, sourceUrl),
  };
}

export function toPublicActiveLeaflet(doc: ActiveLeafletDocument): ActiveLeaflet {
  const hasStoredDocument = Boolean(doc.storagePath) || doc.hasStoredDocumentHint;
  return {
    id: doc.id,
    retailerId: doc.retailerId,
    retailerName: doc.retailerName,
    title: doc.title,
    validFrom: doc.validFrom,
    validTo: doc.validTo,
    validLabel: leafletValidityLabel(doc.validFrom, doc.validTo),
    pageCount: doc.pageCount,
    coverHref: hasStoredDocument ? leafletCoverApiPath(doc.id) : null,
    href: leafletDetailPath(doc.id),
    sourceUrl: doc.sourceUrl,
    mimeKind: doc.mimeKind,
    hasStoredDocument,
  };
}

/** Keep only current non-failed rows and collapse duplicates. Newest row wins. */
export function resolveActiveLeaflets(
  rows: unknown[],
  todayYmd: string,
  limit = ACTIVE_LEAFLET_READ_LIMIT,
): ActiveLeafletDocument[] {
  if (!isValidLeafletYmd(todayYmd) || limit <= 0) return [];

  const parsed = rows
    .map(parseActiveLeafletDocument)
    .filter((doc): doc is ActiveLeafletDocument => doc != null)
    .filter(
      (doc) =>
        isCurrentlyValidLeaflet(doc.validFrom, doc.validTo, todayYmd) &&
        !isFailedLeafletProcessing(doc.processingStatus),
    );

  parsed.sort((a, b) => {
    const byCreated = (b.createdAt ?? "").localeCompare(a.createdAt ?? "");
    if (byCreated !== 0) return byCreated;
    const byFrom = b.validFrom.localeCompare(a.validFrom);
    if (byFrom !== 0) return byFrom;
    return a.id.localeCompare(b.id);
  });

  const seen = new Set<string>();
  const unique: ActiveLeafletDocument[] = [];
  for (const doc of parsed) {
    const key = leafletDedupeKey(doc);
    if (seen.has(key)) continue;
    seen.add(key);
    unique.push(doc);
    if (unique.length >= limit) break;
  }
  return unique;
}
