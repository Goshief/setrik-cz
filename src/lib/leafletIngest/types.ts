/** Leaflet document ingest — server/script only, never a public API. */

export const LEAFLET_STORAGE_BUCKET = "leaflets";

export type HttpGet = (
  url: string,
  init?: { headers?: Record<string, string> },
) => Promise<{
  ok: boolean;
  status: number;
  url: string;
  text: () => Promise<string>;
  bytes: () => Promise<Uint8Array>;
  contentType: string | null;
}>;

export type ValidityEvidence = {
  from: string | null;
  to: string | null;
  /** Human-readable sources (URL, title, JSON field). Never invent a date. */
  evidence: string[];
};

export type DiscoveredLeaflet = {
  retailerId: string;
  title: string;
  sourceUrl: string;
  pdfUrl: string | null;
  internalLeafletKey: string;
  validFrom: string | null;
  validTo: string | null;
  validityEvidence: string[];
  filename: string | null;
  notes?: string[];
};

export type LeafletDocumentRow = {
  id?: string;
  retailer_id: string;
  source_url: string | null;
  internal_leaflet_key: string;
  valid_from: string | null;
  valid_to: string | null;
  storage_bucket: string | null;
  storage_path: string | null;
  page_count: number | null;
  filename: string | null;
  processing_status: string | null;
};

export type ExistingLeafletLookup = {
  findExisting: (input: {
    retailerId: string;
    internalLeafletKey: string;
    validFrom: string | null;
    validTo: string | null;
  }) => Promise<{ id: string } | null>;
};

export type LeafletStorageWriter = {
  upload: (input: {
    bucket: string;
    path: string;
    bytes: Uint8Array;
    contentType: string;
  }) => Promise<void>;
  insertDocument: (row: LeafletDocumentRow) => Promise<{ id: string }>;
  updateDocument?: (
    id: string,
    patch: Partial<LeafletDocumentRow>,
  ) => Promise<void>;
};

export type CoverRenderer = (pdfBytes: Uint8Array) => Promise<Uint8Array | null>;

export type IngestMode = "dry-run" | "apply";

export type IngestItemResult = {
  retailerId: string;
  internalLeafletKey: string;
  title: string;
  sourceUrl: string;
  pdfUrl: string | null;
  validFrom: string | null;
  validTo: string | null;
  pageCount: number | null;
  storagePath: string | null;
  coverPath: string | null;
  action:
    | "would-insert"
    | "inserted"
    | "skipped-duplicate"
    | "skipped-no-pdf"
    | "skipped-unpublished-validity"
    | "skipped-not-current"
    | "failed";
  publishable: boolean;
  notes: string[];
};

export type RetailerIngestResult = {
  retailerId: string;
  listingUrls: string[];
  needsLiveSelector: string | null;
  items: IngestItemResult[];
};

export type DiscoverContext = {
  get: HttpGet;
  /** Optional extra query (Kaufland store_id). */
  extras?: Record<string, string>;
};

export type LeafletRetailerAdapter = {
  retailerId: string;
  listingUrls: string[];
  /**
   * Set when the live listing is blocked, JS-only, or store-scoped so CI
   * cannot prove the selector against production HTML. The parser still
   * runs on recorded fixtures.
   */
  needsLiveSelector: string | null;
  discover: (ctx: DiscoverContext) => Promise<DiscoveredLeaflet[]>;
};
