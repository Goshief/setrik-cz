import { describe, expect, it } from "vitest";
import { loadLeafletDocumentForDelivery } from "@/lib/leafletDocumentRead";

const row = {
  id: "11111111-1111-4111-8111-111111111111",
  storage_bucket: "leaflet-intake",
  storage_path: "admin/lidl/letak.pdf",
  cover_storage_path: null,
  source_url: null,
  valid_from: "2026-10-01",
  valid_to: "2026-10-07",
};

function reader(options: { rpcData?: unknown; rpcError?: boolean; tableData?: unknown }) {
  return {
    rpc: async () => ({ data: options.rpcData ?? null, error: options.rpcError ? { message: "missing" } : null }),
    from: () => ({
      select: () => ({
        eq: () => ({
          maybeSingle: async () => ({ data: options.tableData ?? null, error: null }),
        }),
      }),
    }),
  };
}

describe("loadLeafletDocumentForDelivery", () => {
  it("reads the admin function so a shed table select is not required", async () => {
    const loaded = await loadLeafletDocumentForDelivery(reader({ rpcData: [row] }), row.id);
    expect(loaded?.storage_path).toBe("admin/lidl/letak.pdf");
    expect(loaded?.valid_from).toBe("2026-10-01");
  });

  it("falls back to the table when the admin function is missing", async () => {
    const loaded = await loadLeafletDocumentForDelivery(reader({ rpcError: true, tableData: row }), row.id);
    expect(loaded?.id).toBe(row.id);
  });

  it("returns null when the admin function confirms the leaflet is gone", async () => {
    const loaded = await loadLeafletDocumentForDelivery(reader({ rpcData: [] }), row.id);
    expect(loaded).toBeNull();
  });
});
