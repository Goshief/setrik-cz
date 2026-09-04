import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  ACTIVE_LEAFLETS_RPC_PATH,
  buildActiveLeafletsRpcUrl,
  loadActiveLeafletById,
  loadActiveLeaflets,
} from "./loadActiveLeaflets";

const today = "2026-09-04";
const leafletId = "11111111-1111-4111-8111-111111111111";

function leafletRow(overrides: Record<string, unknown> = {}) {
  return {
    id: leafletId,
    retailer_id: "lidl",
    source_url: "https://www.lidl.cz/letak.pdf",
    internal_leaflet_key: "lidl-2026-w36",
    valid_from: "2026-09-01",
    valid_to: "2026-09-07",
    created_at: "2026-09-01T08:00:00Z",
    storage_bucket: "leaflets",
    storage_path: "lidl/2026-w36.pdf",
    page_count: 8,
    filename: "lidl.pdf",
    processing_status: "ready",
    ...overrides,
  };
}

describe("loadActiveLeaflets", () => {
  beforeEach(() => {
    vi.stubGlobal("fetch", vi.fn());
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  it("reads currently valid documents from the public RPC", async () => {
    vi.mocked(globalThis.fetch).mockResolvedValue({
      ok: true,
      json: async () => [leafletRow()],
    } as Response);

    const result = await loadActiveLeaflets(today);
    expect(result.kind).toBe("ok");
    if (result.kind !== "ok") return;
    expect(result.leaflets).toHaveLength(1);
    expect(result.leaflets[0]?.href).toBe(`/letaky/${leafletId}`);
    const requestUrl = String(vi.mocked(globalThis.fetch).mock.calls[0]?.[0]);
    expect(requestUrl).toContain(ACTIVE_LEAFLETS_RPC_PATH);
    expect(buildActiveLeafletsRpcUrl("https://example.supabase.co").pathname).toBe(
      ACTIVE_LEAFLETS_RPC_PATH,
    );
  });

  it("falls back to a server-only table read when the RPC is not deployed yet", async () => {
    vi.mocked(globalThis.fetch)
      .mockResolvedValueOnce({
        ok: false,
        status: 404,
        json: async () => ({
          code: "PGRST202",
          message: "Could not find the function public.get_active_leaflet_documents",
        }),
      } as Response)
      .mockResolvedValueOnce({
        ok: true,
        json: async () => [leafletRow()],
      } as Response);

    vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "test-service-role");
    const result = await loadActiveLeaflets(today);
    expect(result.kind).toBe("ok");
    const secondUrl = String(vi.mocked(globalThis.fetch).mock.calls[1]?.[0]);
    expect(secondUrl).toContain("/rest/v1/leaflet_documents");
    expect(secondUrl).not.toContain(ACTIVE_LEAFLETS_RPC_PATH);
  });

  it("loads one active leaflet by id for the detail route", async () => {
    vi.mocked(globalThis.fetch).mockResolvedValue({
      ok: true,
      json: async () => [leafletRow()],
    } as Response);

    const result = await loadActiveLeafletById(leafletId, today);
    expect(result.kind).toBe("ok");
    if (result.kind !== "ok") return;
    expect(result.leaflet.href).toBe(`/letaky/${leafletId}`);
    expect(result.document.storagePath).toBe("lidl/2026-w36.pdf");
  });
});
