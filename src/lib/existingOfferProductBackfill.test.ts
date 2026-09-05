import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const migration = readFileSync(
  new URL("../../sql/20260905_backfill_existing_offer_product_identity.sql", import.meta.url),
  "utf8",
);

describe("bod 12 existing offer product backfill", () => {
  it("uses only already accepted and applied product decisions", () => {
    expect(migration).toContain("d.status = 'accepted'");
    expect(migration).toContain("d.applied_at is not null");
    expect(migration).not.toContain("d.status in ('accepted','review'");
  });

  it("never overwrites an existing offer identity", () => {
    expect(migration).toContain("where o.store_product_id is null");
    expect(migration).toContain("and o.store_product_id is null");
  });

  it("requires same-store active store product and matching canonical product", () => {
    expect(migration).toContain("sp.product_id = d.product_id");
    expect(migration).toContain("sp.store_id = o.store_id");
    expect(migration).toContain("sp.is_active = true");
  });

  it("only restores links that the legacy family-key trigger independently agrees with", () => {
    expect(migration).toContain("sp.store_product_key = o.store_id || ':' || o.product_family_key");
  });

  it("synchronizes price history from the applied offer identity", () => {
    expect(migration).toContain("update public.offer_price_snapshots snap");
    expect(migration).toContain("snap.store_product_id is distinct from o.store_product_id");
    expect(migration).toContain("snap.product_id is distinct from sp.product_id");
  });

  it("provides reality metrics for orphan, wrong-store and mismatch detection", () => {
    expect(migration).toContain("audit_existing_offer_product_identity");
    expect(migration).toContain("offer_orphan_store_product");
    expect(migration).toContain("offer_wrong_store");
    expect(migration).toContain("accepted_decision_identity_mismatch");
    expect(migration).toContain("snapshot_identity_mismatch");
  });

  it("is idempotent by construction", () => {
    expect(migration).toContain("is distinct from");
    expect(migration).toContain("select public.backfill_existing_offer_product_identity();");
  });

  it("keeps reconciliation functions service-role only", () => {
    expect(migration).toContain("revoke all on function public.backfill_existing_offer_product_identity() from public, anon, authenticated");
    expect(migration).toContain("grant execute on function public.backfill_existing_offer_product_identity() to service_role");
    expect(migration).toContain("revoke all on function public.audit_existing_offer_product_identity() from public, anon, authenticated");
  });
});
