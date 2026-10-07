import { describe, expect, it, vi } from "vitest";
import { syncOfficialLeaflets } from "@/lib/syncOfficialLeaflets";

describe("syncOfficialLeaflets", () => {
  it("inserts only the missing retailer and ignores duplicates", async () => {
    const upsert = vi.fn(async () => ({ error: null }));
    const client = { from: () => ({ upsert }) };
    const fetchImpl = vi.fn(async (url: string) => {
      if (String(url).includes("kaufland")) {
        return new Response(JSON.stringify({
          flyers: [{
            id: "weekly",
            name: "Kaufland",
            title: "30.09.2026 - 06.10.2026",
            isActive: true,
            pdfUrl: "https://assets.leaflets.schwarz/leaflets/pdfs/weekly/letak.pdf",
            fileSize: 2048,
            publicThumbnail: "https://imgproxy.leaflets.schwarz/token/page.jpg",
            flyerUrlAbsolute: "https://leaflets.kaufland.com/cz-CZ/CZ_cs_KDZ_1000_CZ40-LFT/ar/1000",
            startDate: "2026-09-27",
            endDate: "2026-10-06",
            offerStartDate: "2026-09-30",
            offerEndDate: "2026-10-06",
          }],
        }), { status: 200 });
      }
      return new Response("nope", { status: 500 });
    });

    const inserted = await syncOfficialLeaflets({
      todayYmd: "2026-10-04",
      missingRetailers: ["kaufland"],
      client: client as never,
      fetchImpl: fetchImpl as never,
    });

    expect(inserted).toBe(1);
    expect(fetchImpl).toHaveBeenCalledTimes(1);
    expect(upsert).toHaveBeenCalledWith([
      expect.objectContaining({
        retailer_id: "kaufland",
        storage_bucket: "leaflet-intake",
        storage_path: "kaufland/weekly.pdf",
        internal_leaflet_key: "kaufland:weekly",
        source_url: "https://assets.leaflets.schwarz/leaflets/pdfs/weekly/letak.pdf",
        valid_from: "2026-09-30",
        valid_to: "2026-10-06",
        processing_status: "downloaded",
        notification_status: "disabled",
      }),
    ], { onConflict: "internal_leaflet_key", ignoreDuplicates: true });
  });

  it("keeps the catalog usable when an official source fails", async () => {
    const upsert = vi.fn();
    const inserted = await syncOfficialLeaflets({
      todayYmd: "2026-10-04",
      missingRetailers: ["lidl"],
      client: { from: () => ({ upsert }) } as never,
      fetchImpl: (async () => new Response("down", { status: 503 })) as never,
    });
    expect(inserted).toBe(0);
    expect(upsert).not.toHaveBeenCalled();
  });
});

