import { describe, expect, it, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import { loadActiveLeaflets } from "./loadActiveLeaflets";

function fakeClient(data: unknown, error: unknown = null): SupabaseClient {
  return {
    rpc: vi.fn().mockResolvedValue({ data, error }),
  } as unknown as SupabaseClient;
}

describe("loadActiveLeaflets", () => {
  it("reads only through get_active_leaflet_documents and returns safe ActiveLeaflet DTOs", async () => {
    const client = fakeClient([
      {
        id: "aaaaaaaa-bbbb-4ccc-8ddd-000000000001",
        retailer_id: "billa",
        source_url: "https://www.billa.cz/akcni-letaky",
        valid_from: "2026-09-01",
        valid_to: "2026-09-07",
        created_at: "2026-09-05T08:00:00Z",
        page_count: 40,
        filename: "billa-velky-letak.pdf",
        has_stored_document: true,
      },
    ]);

    const result = await loadActiveLeaflets({
      client,
      todayYmd: "2026-09-05",
      nowMs: Date.parse("2026-09-05T12:00:00Z"),
      limit: 8,
    });

    expect(client.rpc).toHaveBeenCalledWith("get_active_leaflet_documents");
    expect(result.unavailable).toBe(false);
    expect(result.leaflets).toHaveLength(1);
    expect(result.leaflets[0]?.href).toBe("/letaky/aaaaaaaa-bbbb-4ccc-8ddd-000000000001");
    expect(result.leaflets[0]?.coverHref).toBe(
      "/api/letaky/aaaaaaaa-bbbb-4ccc-8ddd-000000000001/cover",
    );
    expect(result.leaflets[0]).toHaveProperty("isNew", true);
    expect(result.leaflets[0]).toHaveProperty("expiryLabel", "Končí za 2 dny");
    expect(result.leaflets[0]).not.toHaveProperty("createdAt");
    expect(result.leaflets[0]).not.toHaveProperty("storage_path");
    expect(result.leaflets[0]).not.toHaveProperty("storagePath");
    expect(result.leaflets[0]).not.toHaveProperty("storage_bucket");
    expect(result.leaflets[0]).not.toHaveProperty("internal_leaflet_key");
  });

  it("does not mark an older persisted document as new", async () => {
    const client = fakeClient([
      {
        id: "aaaaaaaa-bbbb-4ccc-8ddd-000000000002",
        retailer_id: "lidl",
        source_url: "https://example.com/current.pdf",
        valid_from: "2026-09-01",
        valid_to: "2026-09-07",
        created_at: "2026-09-01T08:00:00Z",
        page_count: 20,
        filename: "current.pdf",
        has_stored_document: true,
      },
    ]);

    const result = await loadActiveLeaflets({
      client,
      todayYmd: "2026-09-05",
      nowMs: Date.parse("2026-09-05T12:00:00Z"),
    });

    expect(result.leaflets[0]).toHaveProperty("isNew", false);
    expect(result.leaflets[0]).toHaveProperty("expiryLabel", "Končí za 2 dny");
  });

  it("uses urgent countdown wording when validity ends today", async () => {
    const client = fakeClient([
      {
        id: "aaaaaaaa-bbbb-4ccc-8ddd-000000000003",
        retailer_id: "kaufland",
        source_url: "https://example.com/today.pdf",
        valid_from: "2026-09-01",
        valid_to: "2026-09-05",
        created_at: "2026-09-04T08:00:00Z",
        page_count: 16,
        filename: "today.pdf",
        has_stored_document: true,
      },
    ]);

    const result = await loadActiveLeaflets({ client, todayYmd: "2026-09-05" });
    expect(result.leaflets[0]).toHaveProperty("expiryLabel", "Končí dnes");
  });

  it("returns unavailable instead of leaking/falling back to direct table reads when RPC fails", async () => {
    const client = fakeClient(null, { message: "rpc unavailable" });
    const result = await loadActiveLeaflets({ client, todayYmd: "2026-09-05" });

    expect(result).toEqual({ leaflets: [], unavailable: true });
    expect(client.rpc).toHaveBeenCalledTimes(1);
  });

  it("applies current-date filtering defensively even if the RPC returns stale rows", async () => {
    const client = fakeClient([
      {
        id: "aaaaaaaa-bbbb-4ccc-8ddd-000000000001",
        retailer_id: "lidl",
        source_url: "https://example.com/old.pdf",
        valid_from: "2026-08-20",
        valid_to: "2026-09-04",
        created_at: "2026-09-01T08:00:00Z",
        page_count: 20,
        filename: "old.pdf",
        has_stored_document: true,
      },
    ]);

    const result = await loadActiveLeaflets({ client, todayYmd: "2026-09-05" });
    expect(result).toEqual({ leaflets: [], unavailable: false });
  });

  it("returns an empty available result for limit 0 without touching Supabase", async () => {
    const client = fakeClient([]);
    const result = await loadActiveLeaflets({ client, limit: 0 });

    expect(result).toEqual({ leaflets: [], unavailable: false });
    expect(client.rpc).not.toHaveBeenCalled();
  });
});
