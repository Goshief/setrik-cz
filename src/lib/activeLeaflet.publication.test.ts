import { describe, expect, it } from "vitest";
import { parseActiveLeaflet } from "@/lib/activeLeaflet";

const row = {
  id: "11111111-1111-4111-8111-111111111111",
  retailer_id: "lidl",
  filename: "Lidl leták.pdf",
  source_url: null,
  valid_from: "2026-10-01",
  valid_to: "2026-10-06",
  page_count: 2,
  created_at: "2026-10-04T08:00:00.000Z",
  has_stored_document: true,
  processing_status: "downloaded",
};

describe("public leaflet visibility", () => {
  it("keeps a dated active leaflet and hides a draft or withdrawn one", () => {
    expect(parseActiveLeaflet({ ...row, publication_status: "active" }, "2026-10-04")?.id).toBe(row.id);
    expect(parseActiveLeaflet({ ...row, publication_status: "draft" }, "2026-10-04")).toBeNull();
    expect(parseActiveLeaflet({ ...row, processing_status: "draft" }, "2026-10-04")).toBeNull();
    expect(parseActiveLeaflet({ ...row, publication_status: "archived" }, "2026-10-04")).toBeNull();
    expect(parseActiveLeaflet(row, "2026-10-04")?.retailerId).toBe("lidl");
  });
});
