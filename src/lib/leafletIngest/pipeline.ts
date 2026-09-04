import { leafletDedupeKey } from "@/lib/activeLeaflet";
import { coverStoragePath, pdfStoragePath } from "./cover";
import { countPdfPages } from "./pdfMeta";
import { albertAdapter } from "./retailers/albert";
import { billaAdapter } from "./retailers/billa";
import { globusAdapter } from "./retailers/globus";
import { pennyAdapter } from "./retailers/penny";
import { kauflandAdapter, lidlAdapter } from "./retailers/schwarzRetailers";
import { tescoAdapter } from "./retailers/tesco";
import type {
  CoverRenderer,
  DiscoveredLeaflet,
  ExistingLeafletLookup,
  HttpGet,
  IngestItemResult,
  IngestMode,
  LeafletRetailerAdapter,
  LeafletStorageWriter,
  RetailerIngestResult,
} from "./types";
import { LEAFLET_STORAGE_BUCKET } from "./types";
import { isPublishableValidity, isValidOnDate } from "./validity";

export const LEAFLET_RETAILERS: LeafletRetailerAdapter[] = [
  lidlAdapter,
  kauflandAdapter,
  billaAdapter,
  pennyAdapter,
  albertAdapter,
  tescoAdapter,
  globusAdapter,
];

export function adapterById(id: string): LeafletRetailerAdapter | undefined {
  return LEAFLET_RETAILERS.find((adapter) => adapter.retailerId === id);
}

export function ingestDedupeKey(item: DiscoveredLeaflet): string {
  return leafletDedupeKey({
    retailerId: item.retailerId,
    validFrom: item.validFrom ?? "",
    validTo: item.validTo ?? "",
    sourceUrl: item.sourceUrl,
    internalLeafletKey: item.internalLeafletKey,
    storagePath: pdfStoragePath(item.retailerId, item.internalLeafletKey),
  });
}

export type IngestOptions = {
  mode: IngestMode;
  get: HttpGet;
  lookup?: ExistingLeafletLookup;
  writer?: LeafletStorageWriter;
  coverRenderer?: CoverRenderer;
  extras?: Record<string, string>;
  retailers?: LeafletRetailerAdapter[];
  /** When set, skip leaflets that are not valid on this Prague YMD. */
  asOfYmd?: string;
};

export async function ingestRetailerLeaflets(
  adapter: LeafletRetailerAdapter,
  options: IngestOptions,
): Promise<RetailerIngestResult> {
  const discovered = await adapter.discover({
    get: options.get,
    extras: options.extras,
  });
  const items: IngestItemResult[] = [];
  const seenKeys = new Set<string>();

  for (const leaflet of discovered) {
    const batchKey = ingestDedupeKey(leaflet);
    if (seenKeys.has(batchKey)) {
      items.push(itemResult(leaflet, {
        action: "skipped-duplicate",
        notes: ["duplicate-in-batch"],
      }));
      continue;
    }
    seenKeys.add(batchKey);

    if (!leaflet.pdfUrl) {
      items.push(itemResult(leaflet, {
        action: "skipped-no-pdf",
        notes: [...(leaflet.notes ?? []), "no-pdf-url"],
      }));
      continue;
    }

    const publishable = isPublishableValidity(leaflet.validFrom, leaflet.validTo);
    if (!publishable) {
      items.push(itemResult(leaflet, {
        action: "skipped-unpublished-validity",
        notes: [...(leaflet.notes ?? []), ...leaflet.validityEvidence, "validity-incomplete"],
      }));
      continue;
    }

    if (options.asOfYmd && !isValidOnDate(leaflet.validFrom, leaflet.validTo, options.asOfYmd)) {
      items.push(itemResult(leaflet, {
        action: "skipped-not-current",
        notes: [
          ...(leaflet.notes ?? []),
          `not-valid-on-${options.asOfYmd}`,
        ],
        publishable: true,
      }));
      continue;
    }

    const existing = options.lookup
      ? await options.lookup.findExisting({
          retailerId: leaflet.retailerId,
          internalLeafletKey: leaflet.internalLeafletKey,
          validFrom: leaflet.validFrom,
          validTo: leaflet.validTo,
        })
      : null;
    if (existing) {
      items.push(itemResult(leaflet, {
        action: "skipped-duplicate",
        notes: [`existing-id=${existing.id}`],
      }));
      continue;
    }

    let pdfBytes: Uint8Array;
    try {
      const pdf = await options.get(leaflet.pdfUrl, {
        headers: { "user-agent": "SetrikLeafletIngest/1.0" },
      });
      if (!pdf.ok) {
        items.push(itemResult(leaflet, {
          action: "failed",
          notes: [`pdf-http-${pdf.status}`],
        }));
        continue;
      }
      pdfBytes = await pdf.bytes();
    } catch (error) {
      items.push(itemResult(leaflet, {
        action: "failed",
        notes: [
          `pdf-download-failed:${error instanceof Error ? error.message : "error"}`,
        ],
      }));
      continue;
    }

    const pageCount = countPdfPages(pdfBytes);
    const storagePath = pdfStoragePath(
      leaflet.retailerId,
      leaflet.internalLeafletKey,
    );
    const coverPath = coverStoragePath(storagePath);
    const notes = [
      ...(leaflet.notes ?? []),
      ...leaflet.validityEvidence,
      "publishable",
    ];

    if (options.mode === "dry-run") {
      items.push(itemResult(leaflet, {
        action: "would-insert",
        pageCount,
        storagePath,
        coverPath,
        publishable: true,
        notes: [...notes, "dry-run"],
      }));
      continue;
    }

    if (!options.writer) {
      items.push(itemResult(leaflet, {
        action: "failed",
        notes: ["apply-requires-writer"],
      }));
      continue;
    }

    await options.writer.upload({
      bucket: LEAFLET_STORAGE_BUCKET,
      path: storagePath,
      bytes: pdfBytes,
      contentType: "application/pdf",
    });

    let coverWritten: string | null = null;
    if (options.coverRenderer) {
      try {
        const coverBytes = await options.coverRenderer(pdfBytes);
        if (coverBytes && coverBytes.length > 0) {
          await options.writer.upload({
            bucket: LEAFLET_STORAGE_BUCKET,
            path: coverPath,
            bytes: coverBytes,
            contentType: "image/webp",
          });
          coverWritten = coverPath;
        } else {
          notes.push("cover-renderer-empty");
        }
      } catch {
        notes.push("cover-renderer-failed");
      }
    } else {
      notes.push("cover-renderer-missing");
    }

    const inserted = await options.writer.insertDocument({
      retailer_id: leaflet.retailerId,
      source_url: leaflet.sourceUrl,
      internal_leaflet_key: leaflet.internalLeafletKey,
      valid_from: leaflet.validFrom,
      valid_to: leaflet.validTo,
      storage_bucket: LEAFLET_STORAGE_BUCKET,
      storage_path: storagePath,
      page_count: pageCount,
      filename: leaflet.filename,
      processing_status: "ready",
    });

    items.push(itemResult(leaflet, {
      action: "inserted",
      pageCount,
      storagePath,
      coverPath: coverWritten,
      publishable: true,
      notes: [...notes, `id=${inserted.id}`],
    }));
  }

  return {
    retailerId: adapter.retailerId,
    listingUrls: adapter.listingUrls,
    needsLiveSelector: adapter.needsLiveSelector,
    items,
  };
}

export async function ingestAllRetailers(
  options: IngestOptions,
): Promise<RetailerIngestResult[]> {
  const adapters = options.retailers ?? LEAFLET_RETAILERS;
  const results: RetailerIngestResult[] = [];
  for (const adapter of adapters) {
    try {
      results.push(await ingestRetailerLeaflets(adapter, options));
    } catch (error) {
      results.push({
        retailerId: adapter.retailerId,
        listingUrls: adapter.listingUrls,
        needsLiveSelector: adapter.needsLiveSelector,
        items: [
          {
            retailerId: adapter.retailerId,
            internalLeafletKey: "",
            title: adapter.retailerId,
            sourceUrl: adapter.listingUrls[0] ?? "",
            pdfUrl: null,
            validFrom: null,
            validTo: null,
            pageCount: null,
            storagePath: null,
            coverPath: null,
            action: "failed",
            publishable: false,
            notes: [error instanceof Error ? error.message : "discover-failed"],
          },
        ],
      });
    }
  }
  return results;
}

function itemResult(
  leaflet: DiscoveredLeaflet,
  patch: Partial<IngestItemResult> & { action: IngestItemResult["action"] },
): IngestItemResult {
  return {
    retailerId: leaflet.retailerId,
    internalLeafletKey: leaflet.internalLeafletKey,
    title: leaflet.title,
    sourceUrl: leaflet.sourceUrl,
    pdfUrl: leaflet.pdfUrl,
    validFrom: leaflet.validFrom,
    validTo: leaflet.validTo,
    pageCount: patch.pageCount ?? null,
    storagePath: patch.storagePath ?? null,
    coverPath: patch.coverPath ?? null,
    action: patch.action,
    publishable: patch.publishable ?? isPublishableValidity(leaflet.validFrom, leaflet.validTo),
    notes: patch.notes ?? leaflet.notes ?? [],
  };
}
