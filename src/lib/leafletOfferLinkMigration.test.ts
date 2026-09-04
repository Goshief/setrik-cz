import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const sql = readFileSync(
  new URL("../../sql/20260904_link_offers_to_leaflets.sql", import.meta.url),
  "utf8",
);

describe("leaflet offer lineage migration", () => {
  it("links offers_raw to the exact leaflet document", () => {
    expect(sql).toMatch(/add column if not exists leaflet_id uuid/i);
    expect(sql).toMatch(/foreign key \(leaflet_id\)[\s\S]*references public\.leaflet_documents\(id\)/i);
    expect(sql).toMatch(/c\.approved_offer_id = o\.id[\s\S]*c\.leaflet_id/i);
  });

  it("bounds public offer validity by the source leaflet", () => {
    expect(sql).toMatch(/new\.valid_from := greatest/i);
    expect(sql).toMatch(/new\.valid_to := least/i);
    expect(sql).toMatch(/new\.valid_from > new\.valid_to[\s\S]*raise exception/i);
  });

  it("keeps candidate approvals synchronized with offers", () => {
    expect(sql).toMatch(/sync_approved_candidate_leaflet_to_offer/i);
    expect(sql).toMatch(/after insert or update of approved_offer_id, leaflet_id/i);
  });

  it("publishes only linked and currently valid leaflet documents", () => {
    expect(sql).toMatch(/create or replace view public\.leaflet_offers_visible/i);
    expect(sql).toMatch(/join public\.leaflet_documents d on d\.id = o\.leaflet_id/i);
    expect(sql).toMatch(/current_date between d\.valid_from and d\.valid_to/i);
    expect(sql).toMatch(/v\.source_type = 'leaflet'/i);
  });
});
