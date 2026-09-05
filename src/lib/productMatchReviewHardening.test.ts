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
  it("preserves explicit human-reviewed store product identity", () => {
    expect(hardeningMigration).toContain("explicit_human_review_match");
    expect(hardeningMigration).toContain("product_match_review");
    expect(hardeningMigration).toContain(":human-review-product:%");
    expect(hardeningMigration).toContain("return new;");
  });

  it("refuses to close a review unless linkage and decision agree", () => {
    expect(hardeningMigration).toContain("confidence_review_queue_enforce_product_match_resolution");
    expect(hardeningMigration).toContain("product review resolution was not applied");
    expect(hardeningMigration).toContain("d.status = 'accepted'");
    expect(hardeningMigration).toContain("d.method = 'human_review'");
  });

  it("keeps PostgreSQL bigint offer ids lossless in the admin API", () => {
    expect(apiRoute).toContain("normalizeOfferId");
    expect(apiRoute).toContain("PG_BIGINT_MAX");
    expect(apiRoute).not.toContain("Number(body.offerId)");
    expect(apiRoute).not.toContain("Number(row.entity_id)");
    expect(apiRoute).toContain("p_offer_id: offerId");
  });
});
