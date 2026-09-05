import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const hardeningMigration = readFileSync(
  new URL("../../sql/20260905_product_match_review_hardening.sql", import.meta.url),
  "utf8",
);
const apiRoute = readFileSync(
  new URL("../app/api/admin/product-match-review/route.ts", import.meta.url),
  "utf8",
);

describe("product match review hardening", () => {
  it("preserves an explicit same-store assignment even for an existing store product", () => {
    expect(hardeningMigration).toContain("new.store_product_id is distinct from old.store_product_id");
    expect(hardeningMigration).toContain("sp.id = new.store_product_id");
    expect(hardeningMigration).toContain("sp.store_id = new.store_id");
    expect(hardeningMigration).toContain("sp.is_active = true");
    expect(hardeningMigration).toContain("explicit_same_store_assignment");
  });

  it("refuses to close a review unless linkage and decision agree", () => {
    expect(hardeningMigration).toContain("confidence_review_queue_enforce_product_match_resolution");
    expect(hardeningMigration).toContain("product review resolution was not applied");
    expect(hardeningMigration).toContain("d.status = 'accepted'");
    expect(hardeningMigration).toContain("d.method = 'human_review'");
  });

  it("returns PostgreSQL bigint offer ids as text before JSON reaches the admin API", () => {
    expect(hardeningMigration).toContain("get_product_match_review_context");
    expect(hardeningMigration).toContain("o.id::text as offer_id");
    expect(apiRoute).toContain('supabase.rpc("get_product_match_review_context"');
    expect(apiRoute).toContain("normalizeOfferId");
    expect(apiRoute).toContain("PG_BIGINT_MAX");
    expect(apiRoute).not.toContain("Number(body.offerId)");
    expect(apiRoute).not.toContain("Number(row.entity_id)");
    expect(apiRoute).toContain("p_offer_id: offerId");
  });
});
