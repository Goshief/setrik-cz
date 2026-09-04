import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const sql = readFileSync(
  new URL("../../sql/20260904_create_product_matching_engine.sql", import.meta.url),
  "utf8",
);

describe("product matching migration", () => {
  it("prioritizes existing retailer mapping before fuzzy matching", () => {
    expect(sql).toContain("if o.store_product_id is not null then");
    expect(sql).toContain("existing_store_product");
  });

  it("auto-applies only strict, high-confidence matches", () => {
    expect(sql).toContain("r.score>=0.92");
    expect(sql).toContain("(r.score-second_score)>=0.12");
    expect(sql).toContain("r.name_sim>=0.85");
    expect(sql).toContain("r.qty_exact or (r.name_sim=1 and r.brand_exact)");
  });

  it("penalizes conflicting brand, quantity and known taxonomy anomalies", () => {
    expect(sql).toContain("pn.brand_key<>op.brand_key");
    expect(sql).toContain("op.quantity_value*0.10");
    expect(sql).toContain("comparison_group_category_mismatch");
  });

  it("routes uncertain real-retailer offers into review instead of guessing", () => {
    expect(sql).toContain("decision_status:='review'");
    expect(sql).toContain("decision_status:='no_match'");
    expect(sql).toContain("confidence_review_queue");
    expect(sql).toContain("feature='product_matching'");
  });

  it("keeps matching internals service-role only", () => {
    expect(sql).toContain("enable row level security");
    expect(sql).toContain("revoke all on public.product_match_decisions from anon,authenticated");
  });
});
