import { describe, expect, it, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import { loadActiveLeafletDetail } from "./loadActiveLeafletDetail";

function fakeClient(data: unknown, error: unknown = null): SupabaseClient {
  return {
    rpc: vi.fn().mockResolvedValue({ data, error }),
  } as unknown as SupabaseClient;
}

const id = "aaaaaaaa-bbbb-4ccc-8ddd-000000000001";

const row = {
  id,
  retailer_id: "billa",
  source_url: "https://www.billa.cz/akcni-letaky",
  valid_from: "2026-09-01",
  valid_to: "2026-09-07",
  created_at: "2026-09-05T08:00:00Z",
  page_count: 40,
  filename: "billa-velky-letak.pdf",
  has_stored_document: true,
};

describe("loadActiveLeafletDetail", () => {
  it("loads one document only through the safe detail RPC", async () => {
    const client = fakeClient([row]);
    const result = await loadActiveLeafletDetail(id, {
      client,
      todayYmd: "2026-09-05",
      nowMs: Date.parse("2026-09-05T12:00:00Z"),
    });

    expect(client.rpc).toHaveBeenCalledWith("get_active_leaflet_document", { p_id: id });
    expect(result.kind).toBe("ok");
    if (result.kind !== "ok") return;
    expect(result.leaflet.href).toBe(`/letaky/${id}`);
    expect(result.leaflet.coverHref).toBe(`/api/letaky/${id}/cover`);
    expect(result.leaflet).toHaveProperty("isNew", true);
    expect(result.leaflet).toHaveProperty("expiryLabel", "Končí za 2 dny");
    expect(result.leaflet).not.toHaveProperty("storage_path");
    expect(result.leaflet).not.toHaveProperty("storagePath");
    expect(result.leaflet).not.toHaveProperty("storage_bucket");
    expect(result.leaflet).not.toHaveProperty("internal_leaflet_key");
  });

  it("returns not_found for an invalid uuid without touching Supabase", async () => {
    const client = fakeClient([]);
    const result = await loadActiveLeafletDetail("not-a-uuid", { client });
    expect(result).toEqual({ kind: "not_found" });
    expect(client.rpc).not.toHaveBeenCalled();
  });

  it("returns not_found when the safe RPC has no current row", async () => {
    const client = fakeClient([]);
    expect(await loadActiveLeafletDetail(id, { client, todayYmd: "2026-09-05" })).toEqual({
      kind: "not_found",
    });
  });

  it("defensively rejects a stale row even if returned by the RPC", async () => {
    const client = fakeClient([{ ...row, valid_to: "2026-09-04" }]);
    expect(await loadActiveLeafletDetail(id, { client, todayYmd: "2026-09-05" })).toEqual({
      kind: "not_found",
    });
  });

  it("returns unavailable on RPC failure instead of falling back to leaflet_documents", async () => {
    const client = fakeClient(null, { message: "rpc unavailable" });
    expect(await loadActiveLeafletDetail(id, { client })).toEqual({ kind: "unavailable" });
    expect(client.rpc).toHaveBeenCalledTimes(1);
  });
});
