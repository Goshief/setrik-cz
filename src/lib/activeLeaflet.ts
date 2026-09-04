import { formatDateCs, parseOfferDateYmd } from "@/lib/offerDisplay";
import { formatStoreDisplayName } from "@/lib/storeDisplayName";

export const ACTIVE_LEAFLET_HOME_LIMIT = 8;
export const ACTIVE_LEAFLET_READ_LIMIT = 200;
export const ACTIVE_LEAFLETS_REVALIDATE_SECONDS = 900;

export const ACTIVE_LEAFLETS_API_PATH = "/api/letaky";
export const LEAFLET_CATALOG_PATH = "/letaky";

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const FAILED_PROCESSING = new Set([
  "failed",
  "error",
  "rejected",
  "cancelled",
  "canceled",
]);

export type LeafletMimeKind = "pdf" | "image" | "unknown";

/**
 * Server-only leaflet_documents row. May hold storageBucket/storagePath for
 * signed URLs. Never serialize this type to the browser or JSON APIs.
 */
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
  pageCount: number | null;
  filename: string | null;
  processingStatus: string | null;
  mimeKind: LeafletMimeKind;
};

/**
 * Public ActiveLeaflet DTO (homepage, catalog, JSON).
 * Fields: id, retailerId, retailerName, title, validFrom, validTo, validLabel,
 * pageCount, coverHref, href, sourceUrl.
 * mimeKind / hasStoredDocument are viewer extras only — never bucket, path,
 * processing_status, import_id, or internal_leaflet_key.
 */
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

export function leafletDedupeKey(doc: Pick<
  ActiveLeafletDocument,
  "retailerId" | "validFrom" | "validTo" | "sourceUrl" | "internalLeafletKey" | "storagePath"
>): string {
  const source =
    doc.internalLeafletKey ||
    doc.sourceUrl ||
    doc.storagePath ||
    "";
  return [doc.retailerId, doc.validFrom, doc.validTo, source].join("::");
}

export function isCurrentlyValidLeaflet(
  validFrom: string,
  validTo: string,
  todayYmd: string,
): boolean {
  return validFrom <= todayYmd && validTo >= todayYmd;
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

export function parseActiveLeafletDocument(
  raw: unknown,
): ActiveLeafletDocument | null {
  if (typeof raw !== "object" || raw == null) return null;
  const row = raw as Record<string, unknown>;
  const id = text(row.id);
  if (!isLeafletDocumentId(id)) return null;

  const retailerId = text(row.retailer_id ?? row.store_id).toLowerCase();
  if (!retailerId) return null;

  const validFrom = parseOfferDateYmd(row.valid_from);
  const validTo = parseOfferDateYmd(row.valid_to);
  if (!validFrom || !validTo) return null;

  const sourceUrl = isHttpUrl(text(row.source_url)) ? text(row.source_url) : null;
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
    pageCount: intOrNull(row.page_count),
    filename,
    processingStatus: text(row.processing_status) || null,
    mimeKind: inferLeafletMimeKind(filename, storagePath, sourceUrl),
  };
}

export function toPublicActiveLeaflet(doc: ActiveLeafletDocument): ActiveLeaflet {
  const hasStoredDocument = Boolean(doc.storagePath);
  return {
    id: doc.id,
    retailerId: doc.retailerId,
    retailerName: doc.retailerName,
    title: doc.title,
    validFrom: doc.validFrom,
    validTo: doc.validTo,
    validLabel: leafletValidityLabel(doc.validFrom, doc.validTo),
    pageCount: doc.pageCount,
    coverHref:
      hasStoredDocument && doc.mimeKind === "image"
        ? leafletCoverApiPath(doc.id)
        : null,
    href: leafletDetailPath(doc.id),
    sourceUrl: doc.sourceUrl,
    mimeKind: doc.mimeKind,
    hasStoredDocument,
  };
}

/**
 * Keep currently valid documents, drop failed imports, and collapse duplicates
 * for the same retailer + period + source. Newest created_at wins.
 */
export function resolveActiveLeaflets(
  rows: unknown[],
  todayYmd: string,
  limit = ACTIVE_LEAFLET_READ_LIMIT,
): ActiveLeafletDocument[] {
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

const OFFER_PRICE_RE = /\d+(?:[.,]\d+)?\s*Kč/;

export function looksLikeOfferPriceLabel(value: string): boolean {
  return OFFER_PRICE_RE.test(value);
}

export function leafletHrefDocumentId(href: string): string | null {
  if (!href.startsWith(`${LEAFLET_CATALOG_PATH}/`)) return null;
  const rest = href.slice(LEAFLET_CATALOG_PATH.length + 1);
  const id = decodeURIComponent((rest.split(/[?#]/, 1)[0] ?? "").trim());
  return isLeafletDocumentId(id) ? id : null;
}

export function isActiveLeaflet(value: unknown): value is ActiveLeaflet {
  if (typeof value !== "object" || value == null) return false;
  const row = value as Record<string, unknown>;
  const id = String(row.id ?? "");
  if (!isLeafletDocumentId(id)) return false;
  if (typeof row.retailerName !== "string" || typeof row.title !== "string") {
    return false;
  }
  if (typeof row.href !== "string") return false;
  if (row.href.includes("/nabidky") || /(^|\/)akce(\?|$)/.test(row.href)) {
    return false;
  }
  return leafletHrefDocumentId(row.href) === id;
}

/** Homepage/catalog cards: real leaflet_documents only, never product offers. */
export function isRenderableHomeLeaflet(value: unknown): value is ActiveLeaflet {
  if (!isActiveLeaflet(value)) return false;
  const labels = [value.retailerName, value.title, value.validLabel ?? ""];
  if (labels.some((label) => looksLikeOfferPriceLabel(label))) return false;
  if (labels.some((label) => label.includes("/nabidky"))) return false;
  return typeof value.validLabel === "string" && value.validLabel.length > 0;
}

export function selectRenderableHomeLeaflets(
  leaflets: readonly unknown[],
  limit = ACTIVE_LEAFLET_HOME_LIMIT,
): ActiveLeaflet[] {
  const selected: ActiveLeaflet[] = [];
  for (const item of leaflets) {
    if (!isRenderableHomeLeaflet(item)) continue;
    selected.push(item);
    if (selected.length >= limit) break;
  }
  return selected;
}
