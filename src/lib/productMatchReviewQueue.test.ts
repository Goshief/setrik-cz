import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const migration = readFileSync(
  new URL("../../sql/20260904_product_match_review_queue.sql", import.meta.url),
  "utf8",
);
const apiRoute = readFileSync(
  new URL("../app/api/admin/product-match-review/route.ts", import.meta.url),
  "utf8",
);
const adminPage = readFileSync(
  new URL("../app/admin/review/page.tsx", import.meta.url),
  "utf8",
);

describe("product match review queue", () => {
  it("keeps human resolution transactional and service-role only", () => {
    expect(migration).toContain("resolve_product_match_review");
    expect(migration).toContain("for update");
    expect(migration).toContain("grant execute on function public.resolve_product_match_review");
    expect(migration).toContain("to service_role");
  });

  it("can confirm, remap, or reject an uncertain match", () => {
    expect(migration).toContain("approve_candidate");
    expect(migration).toContain("select_product");
    expect(migration).toContain("reject_match");
    expect(migration).toContain("update public.offers_raw");
    expect(migration).toContain("update public.product_match_decisions");
  });

  it("requires an authenticated admin before using service role", () => {
    expect(apiRoute).toContain('requireAdminApi("/api/admin/product-match-review"');
    expect(apiRoute).toContain("getSupabaseAdmin()");
    expect(apiRoute.indexOf("requireAdminApi")).toBeLessThan(apiRoute.indexOf("getSupabaseAdmin()"));
  });

  it("exposes the queue in the existing admin review page", () => {
    expect(adminPage).toContain("ProductMatchReviewQueue");
    expect(adminPage).toContain("Review queue produktů");
  });
});
