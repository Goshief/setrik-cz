import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
const sql=readFileSync(new URL("../../sql/040_offer_price_snapshots_hardening.sql",import.meta.url),"utf8");
describe("P07 snapshot migration",()=>{
  it("má privátní trigger a veřejný read-only přístup",()=>{
    expect(sql).toContain("private.capture_offer_price_snapshot");
    expect(sql).toContain("revoke all on table public.offer_price_snapshots from anon, authenticated");
    expect(sql).toContain("grant select on table public.offer_price_snapshots to anon, authenticated");
  });
  it("udržuje identitu a idempotentní backfill",()=>{
    expect(sql).toContain("product_family_key");
    expect(sql).toContain("on conflict (offers_raw_id, snapshot_revision) do update");
    expect(sql).toContain("new.price_total is distinct from old.price_total");
  });
});
