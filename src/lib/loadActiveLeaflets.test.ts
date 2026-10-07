import { beforeEach, describe, expect, it, vi } from "vitest";
import { loadActiveLeaflets } from "@/lib/loadActiveLeaflets";

const syncOfficialLeaflets = vi.hoisted(() => vi.fn(async () => 1));
const createPublicSupabaseClient = vi.hoisted(() => vi.fn());

vi.mock("@/lib/syncOfficialLeaflets", () => ({
  syncOfficialLeaflets,
}));
vi.mock("@/lib/supabase/public", () => ({
  createPublicSupabaseClient: () => createPublicSupabaseClient(),
}));

const lidl = leaflet("11111111-1111-4111-8111-111111111111", "lidl");
const albert = leaflet("22222222-2222-4222-8222-222222222222", "albert");
const kaufland = leaflet("33333333-3333-4333-8333-333333333333", "kaufland");

describe("loadActiveLeaflets", () => {
  beforeEach(() => {
    syncOfficialLeaflets.mockClear();
    createPublicSupabaseClient.mockReset();
  });

  it("refreshes official leaflets when a required retailer is missing", async () => {
    const rpc = vi.fn()
      .mockResolvedValueOnce({ data: [lidl], error: null })
      .mockResolvedValueOnce({ data: [lidl, albert, kaufland], error: null });
    createPublicSupabaseClient.mockReturnValue({ rpc });

    const result = await loadActiveLeaflets({ todayYmd: "2026-10-04" });

    expect(syncOfficialLeaflets).toHaveBeenCalledWith(expect.objectContaining({
      todayYmd: "2026-10-04",
      missingRetailers: ["albert", "billa", "globus", "kaufland", "penny", "rossmann", "tesco", "teta"],
    }));
    expect(result.unavailable).toBe(false);
    expect(result.leaflets.map((item) => item.retailerId).sort()).toEqual(["albert", "kaufland", "lidl"]);
  });

  it("refreshes other retailers even when the three original retailers are present", async () => {
    createPublicSupabaseClient.mockReturnValue({
      rpc: vi.fn(async () => ({ data: [lidl, albert, kaufland], error: null })),
    });
    const result = await loadActiveLeaflets({ todayYmd: "2026-10-04", limit: 2 });
    expect(syncOfficialLeaflets).toHaveBeenCalledWith(expect.objectContaining({ missingRetailers: ["billa", "globus", "penny", "rossmann", "tesco", "teta"] }));
    expect(result.leaflets).toHaveLength(2);
  });

  it("keeps an injected client read-only", async () => {
    const client = { rpc: vi.fn(async () => ({ data: [], error: null })) };
    const result = await loadActiveLeaflets({ todayYmd: "2026-10-04", client: client as never });
    expect(syncOfficialLeaflets).not.toHaveBeenCalled();
    expect(result).toEqual({ leaflets: [], unavailable: false });
  });
});

function leaflet(id: string, retailerId: string) {
  return {
    id,
    retailer_id: retailerId,
    filename: `${retailerId} akční leták.pdf`,
    source_url: "https://assets.leaflets.schwarz/leaflets/pdfs/example/letak.pdf",
    valid_from: "2026-10-01",
    valid_to: "2026-10-06",
    page_count: 4,
    created_at: "2026-10-04T08:00:00.000Z",
    has_stored_document: true,
  };
}

