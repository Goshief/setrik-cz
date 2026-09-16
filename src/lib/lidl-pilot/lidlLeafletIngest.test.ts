import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  ingestLidlLeafletPdf,
  type LidlLeafletIngestRpcClient,
} from "./lidlLeafletIngest";
import type { LeafletLayoutCandidate, SourceItemDraft } from "./types";

const PDF_BYTES = new TextEncoder().encode(
  "%PDF-1.4\n% deterministic Lidl fixture\n1 0 obj<</Type/Catalog>>endobj\n%%EOF",
);

const CANDIDATES = [
  {
    page_no: 1,
    source_bbox: { x: 38.2, y: 640.1, width: 210.4, height: 180.8 },
    source_text: "Máslo 250 g 19,90",
    product_name: "Máslo",
    pack_unit: "g",
    pack_unit_qty: 250,
    price_sale: 19.9,
    leaflet_valid_from: "2026-09-17",
    leaflet_valid_to: "2026-09-20",
  },
  {
    page_no: 2,
    source_bbox: { x: 12, y: 24, width: 100, height: 80 },
    source_text: "Minerální voda 1,5 l 8,90",
    product_name: "Minerální voda",
    pack_unit: "l",
    pack_unit_qty: 1.5,
    price_sale: 8.9,
  },
  {
    page_no: 3,
    source_bbox: { x: 20, y: 40, width: 120, height: 90 },
    source_text: "Parkside vrtačka 999 Kč",
    product_name: "Parkside vrtačka",
    price_sale: 999,
  },
] satisfies readonly LeafletLayoutCandidate[];

type FakeState = {
  imports: Map<string, { id: string; sourceItems: Map<string, string> }>;
  offers: Set<string>;
};

function cloneState(state: FakeState): FakeState {
  return {
    imports: new Map(
      [...state.imports].map(([checksum, value]) => [
        checksum,
        { id: value.id, sourceItems: new Map(value.sourceItems) },
      ] as const),
    ),
    offers: new Set(state.offers),
  };
}

class IsolatedAtomicRpc implements LidlLeafletIngestRpcClient {
  state: FakeState = { imports: new Map(), offers: new Set() };

  constructor(private readonly failAfterSourceItems: number | null = null) {}

  async rpc(
    _functionName: "ingest_lidl_leaflet",
    args: {
      p_source_checksum: string;
      p_pdf_bytes: number;
      p_items: SourceItemDraft[];
      p_filename: string | null;
      p_source_url: string | null;
    },
  ) {
    const transaction = cloneState(this.state);
    let imported = transaction.imports.get(args.p_source_checksum);
    const importCreated = !imported;
    if (!imported) {
      imported = {
        id: `import-${transaction.imports.size + 1}`,
        sourceItems: new Map(),
      };
      transaction.imports.set(args.p_source_checksum, imported);
    }

    let sourceItemsCreated = 0;
    let sourceItemsReused = 0;
    let offersCreated = 0;
    let offersReused = 0;
    let skippedOutOfScope = 0;

    for (const item of args.p_items) {
      if (!item.in_scope) {
        skippedOutOfScope += 1;
        continue;
      }

      let sourceItemId = imported.sourceItems.get(item.fingerprint);
      if (!sourceItemId) {
        sourceItemId = `source-${imported.sourceItems.size + 1}`;
        imported.sourceItems.set(item.fingerprint, sourceItemId);
        sourceItemsCreated += 1;
      } else {
        sourceItemsReused += 1;
      }

      if (
        this.failAfterSourceItems !== null &&
        sourceItemsCreated === this.failAfterSourceItems
      ) {
        return { data: null, error: { message: "forced transaction failure" } };
      }

      if (transaction.offers.has(sourceItemId)) {
        offersReused += 1;
      } else {
        transaction.offers.add(sourceItemId);
        offersCreated += 1;
      }
    }

    this.state = transaction;
    return {
      error: null,
      data: {
        import_id: imported.id,
        import_created: importCreated,
        source_items_created: sourceItemsCreated,
        source_items_reused: sourceItemsReused,
        offers_created: offersCreated,
        offers_reused: offersReused,
        skipped_out_of_scope: skippedOutOfScope,
      },
    };
  }

  counts() {
    return {
      imports: this.state.imports.size,
      sourceItems: [...this.state.imports.values()].reduce(
        (sum, value) => sum + value.sourceItems.size,
        0,
      ),
      offers: this.state.offers.size,
    };
  }
}

describe("Lidl leaflet Step D ingest", () => {
  it("is idempotent across three ingests of the exact same PDF bytes", async () => {
    const database = new IsolatedAtomicRpc();
    const input = {
      pdfBytes: PDF_BYTES,
      candidates: CANDIDATES,
      filename: "lidl-fixture.pdf",
    };

    const first = await ingestLidlLeafletPdf(input, database);
    const second = await ingestLidlLeafletPdf(input, database);
    const third = await ingestLidlLeafletPdf(input, database);

    expect(first).toMatchObject({
      importCreated: true,
      sourceItemsCreated: 2,
      offersCreated: 2,
      skipped: { out_of_scope: 1, invalid: 0 },
    });
    expect(second).toMatchObject({
      importId: first.importId,
      importCreated: false,
      sourceItemsCreated: 0,
      sourceItemsReused: 2,
      offersCreated: 0,
      offersReused: 2,
      skipped: { out_of_scope: 1, invalid: 0 },
    });
    expect(third).toEqual(second);
    expect(database.counts()).toEqual({ imports: 1, sourceItems: 2, offers: 2 });
  });

  it("keeps missing GTIN/external_id valid and never stores out-of-scope offers", async () => {
    const database = new IsolatedAtomicRpc();
    const result = await ingestLidlLeafletPdf(
      { pdfBytes: PDF_BYTES, candidates: CANDIDATES },
      database,
    );

    expect(result.skipped.out_of_scope).toBe(1);
    expect(database.counts()).toEqual({ imports: 1, sourceItems: 2, offers: 2 });
  });

  it("leaves no partial state when the atomic RPC fails mid-transaction", async () => {
    const database = new IsolatedAtomicRpc(1);

    await expect(
      ingestLidlLeafletPdf({ pdfBytes: PDF_BYTES, candidates: CANDIDATES }, database),
    ).rejects.toThrow("forced transaction failure");
    expect(database.counts()).toEqual({ imports: 0, sourceItems: 0, offers: 0 });
  });

  it("locks the additive migration, uniqueness and service-role-only RPC contract", () => {
    const sql = readFileSync(
      "sql/20260916_lidl_leaflet_idempotent_ingest.sql",
      "utf8",
    ).toLowerCase();

    expect(sql).toContain("unique (retailer_id, source_type, source_checksum)");
    expect(sql).toContain("unique (import_id, fingerprint)");
    expect(sql).toContain("unique (source_item_id)");
    expect(sql).toContain("create or replace function public.ingest_lidl_leaflet");
    expect(sql).toContain("security invoker");
    expect(sql).toContain("alter table public.source_items enable row level security");
    expect(sql).toContain("alter table public.offers enable row level security");
    expect(sql).toContain("from public, anon, authenticated");
    expect(sql).toContain("to service_role");
    expect(sql).not.toMatch(/\b(drop|truncate|delete\s+from)\b/);
  });
});
