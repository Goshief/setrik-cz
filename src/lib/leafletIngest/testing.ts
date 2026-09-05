import type { ExistingLeafletLookup, HttpGet, LeafletStorageWriter } from "./types";

export function createFetchHttpGet(fetchImpl: typeof fetch = fetch): HttpGet {
  return async (url, init) => {
    const response = await fetchImpl(url, {
      headers: init?.headers,
      redirect: "follow",
    });
    const contentType = response.headers.get("content-type");
    const buffer = Buffer.from(await response.arrayBuffer());
    return {
      ok: response.ok,
      status: response.status,
      url: response.url,
      contentType,
      text: async () => buffer.toString("utf8"),
      bytes: async () => new Uint8Array(buffer),
    };
  };
}

export function createMemoryLookup(
  rows: Array<{
    id: string;
    retailer_id: string;
    internal_leaflet_key: string;
    valid_from: string | null;
    valid_to: string | null;
  }> = [],
): ExistingLeafletLookup {
  return {
    async findExisting(input) {
      const hit = rows.find(
        (row) =>
          row.retailer_id === input.retailerId &&
          row.internal_leaflet_key === input.internalLeafletKey &&
          (row.valid_from ?? "") === (input.validFrom ?? "") &&
          (row.valid_to ?? "") === (input.validTo ?? ""),
      );
      return hit ? { id: hit.id } : null;
    },
  };
}

export function createMemoryWriter(): LeafletStorageWriter & {
  files: Map<string, Uint8Array>;
  documents: Array<Record<string, unknown>>;
} {
  const files = new Map<string, Uint8Array>();
  const documents: Array<Record<string, unknown>> = [];
  let seq = 1;
  return {
    files,
    documents,
    async upload({ path, bytes }) {
      files.set(path, bytes);
    },
    async insertDocument(row) {
      const id = row.id ?? `00000000-0000-4000-8000-${String(seq).padStart(12, "0")}`;
      seq += 1;
      documents.push({ ...row, id });
      return { id };
    },
  };
}
