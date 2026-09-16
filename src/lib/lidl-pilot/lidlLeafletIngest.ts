import {
  leafletCandidateToSourceItem,
  leafletFileChecksum,
  leafletImportKey,
} from "./leafletToSourceItem";
import type { LeafletLayoutCandidate, SourceItemDraft } from "./types";

const RPC_NAME = "ingest_lidl_leaflet";

export type LidlLeafletIngestInput = {
  /** Original, unmodified PDF bytes. */
  pdfBytes: Uint8Array;
  /** Facts emitted by the existing parser; this flow does not parse or match products. */
  candidates: readonly LeafletLayoutCandidate[];
  filename?: string | null;
  sourceUrl?: string | null;
};

export type LidlLeafletIngestResult = {
  importId: string;
  importCreated: boolean;
  sourceItemsCreated: number;
  sourceItemsReused: number;
  offersCreated: number;
  offersReused: number;
  skipped: {
    out_of_scope: number;
    invalid: number;
  };
};

type RpcError = { message: string };

export type LidlLeafletIngestRpcClient = {
  rpc(
    functionName: typeof RPC_NAME,
    args: {
      p_source_checksum: string;
      p_pdf_bytes: number;
      p_items: SourceItemDraft[];
      p_filename: string | null;
      p_source_url: string | null;
    },
  ): PromiseLike<{ data: unknown; error: RpcError | null }>;
};

type DatabaseResult = {
  import_id: string;
  import_created: boolean;
  source_items_created: number;
  source_items_reused: number;
  offers_created: number;
  offers_reused: number;
  skipped_out_of_scope: number;
};

function isDatabaseResult(value: unknown): value is DatabaseResult {
  if (!value || typeof value !== "object") return false;
  const row = value as Record<string, unknown>;
  return (
    typeof row.import_id === "string" &&
    typeof row.import_created === "boolean" &&
    typeof row.source_items_created === "number" &&
    typeof row.source_items_reused === "number" &&
    typeof row.offers_created === "number" &&
    typeof row.offers_reused === "number" &&
    typeof row.skipped_out_of_scope === "number"
  );
}

function prepareCandidates(candidates: readonly LeafletLayoutCandidate[]): {
  items: SourceItemDraft[];
  invalid: number;
} {
  const items: SourceItemDraft[] = [];
  let invalid = 0;

  for (const candidate of candidates) {
    const item = leafletCandidateToSourceItem(candidate);
    if (!item) {
      invalid += 1;
      continue;
    }

    // Out-of-scope observations are sent only so the atomic RPC can count the
    // explicit reason. They are skipped before any source_item/offer insert.
    if (!item.in_scope) {
      items.push(item);
      continue;
    }

    if (
      item.page_number == null ||
      item.page_number < 1 ||
      item.raw_price == null ||
      item.raw_price <= 0
    ) {
      invalid += 1;
      continue;
    }

    items.push(item);
  }

  return { items, invalid };
}

/**
 * Adapts parser facts and performs exactly one RPC call. The PostgreSQL
 * function owns the import/source_items/offers transaction boundary.
 */
export async function ingestLidlLeafletPdf(
  input: LidlLeafletIngestInput,
  client: LidlLeafletIngestRpcClient,
): Promise<LidlLeafletIngestResult> {
  if (input.pdfBytes.byteLength === 0) {
    throw new Error("Lidl leaflet PDF bytes must not be empty.");
  }

  const importKey = leafletImportKey(leafletFileChecksum(input.pdfBytes));
  const prepared = prepareCandidates(input.candidates);
  const { data, error } = await client.rpc(RPC_NAME, {
    p_source_checksum: importKey.source_checksum,
    p_pdf_bytes: input.pdfBytes.byteLength,
    p_items: prepared.items,
    p_filename: input.filename?.trim() || null,
    p_source_url: input.sourceUrl?.trim() || null,
  });

  if (error) {
    throw new Error(`Lidl leaflet ingest failed: ${error.message}`);
  }
  if (!isDatabaseResult(data)) {
    throw new Error("Lidl leaflet ingest returned an invalid database result.");
  }

  return {
    importId: data.import_id,
    importCreated: data.import_created,
    sourceItemsCreated: data.source_items_created,
    sourceItemsReused: data.source_items_reused,
    offersCreated: data.offers_created,
    offersReused: data.offers_reused,
    skipped: {
      out_of_scope: data.skipped_out_of_scope,
      invalid: prepared.invalid,
    },
  };
}
