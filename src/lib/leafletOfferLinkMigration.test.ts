import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const lineageSql = readFileSync(
  new URL("../../sql/20260904_link_offers_to_leaflets.sql", import.meta.url),
  "utf8",
);
const publicSql = readFileSync(
  new URL("../../sql/20260904_expose_active_leaflet_offers_safely.sql", import.meta.url),
  "utf8",
);

describe("leaflet offer lineage migration", () => {
  it("links offers_raw to the exact leaflet document", () => {
    expect(lineageSql).toMatch(/add column if not exists leaflet_id uuid/i);
    expect(lineageSql).toMatch(/foreign key \(leaflet_id\)[\s\S]*references public\.leaflet_documents\(id\)/i);
    expect(lineageSql).toMatch(/c\.approved_offer_id = o\.id[\s\S]*c\.leaflet_id/i);
  });

  it("bounds public offer validity by the source leaflet", () => {
    expect(lineageSql).toMatch(/new\.valid_from := greatest/i);
    expect(lineageSql).toMatch(/new\.valid_to := least/i);
    expect(lineageSql).toMatch(/new\.valid_from > new\.valid_to[\s\S]*raise exception/i);
  });

  it("keeps candidate approvals synchronized with offers", () => {
    expect(lineageSql).toMatch(/sync_approved_candidate_leaflet_to_offer/i);
    expect(lineageSql).toMatch(/after insert or update of approved_offer_id, leaflet_id/i);
  });

  it("exposes only validated current leaflets without granting raw-table reads", () => {
    expect(publicSql).toMatch(/security definer/i);
    expect(publicSql).toMatch(/returns setof public\.offers_visible/i);
    expect(publicSql).toMatch(/join public\.leaflet_documents d on d\.id = o\.leaflet_id/i);
    expect(publicSql).toMatch(/current_date between d\.valid_from and d\.valid_to/i);
    expect(publicSql).toMatch(/v\.source_type = 'leaflet'/i);
    expect(publicSql).toMatch(/revoke all on function public\.get_active_leaflet_offers\(\) from public/i);
    expect(publicSql).toMatch(/grant execute on function public\.get_active_leaflet_offers\(\) to anon, authenticated/i);
  });
});

describe("active leaflet documents public RPC", () => {
  const documentsSql = readFileSync(
    new URL("../../sql/20260904_expose_active_leaflet_documents_safely.sql", import.meta.url),
    "utf8",
  );

  it("exposes currently valid leaflet_documents without granting table reads", () => {
    expect(documentsSql).toMatch(/create or replace function public\.get_active_leaflet_documents\(\)/i);
    expect(documentsSql).toMatch(/from public\.leaflet_documents d/i);
    expect(documentsSql).toMatch(/current_date between d\.valid_from::date and d\.valid_to::date/i);
    expect(documentsSql).toMatch(/revoke all on function public\.get_active_leaflet_documents\(\) from public, anon, authenticated/i);
    expect(documentsSql).toMatch(/grant execute on function public\.get_active_leaflet_documents\(\) to anon, authenticated/i);
    expect(documentsSql).toMatch(/get_active_offers_for_leaflet\(p_leaflet_id uuid\)/i);
    expect(documentsSql).toMatch(/o\.leaflet_id/i);
    expect(documentsSql).toMatch(/revoke all on table public\.leaflet_documents from public, anon, authenticated/i);
    expect(documentsSql).not.toMatch(/grant select on table public\.leaflet_documents/i);
    expect(documentsSql).toMatch(/alter table public\.leaflet_documents enable row level security/i);
    expect(documentsSql).toMatch(/notify pgrst,\s*'reload schema'/i);
    expect(documentsSql).toMatch(/security definer/i);
  });
});
