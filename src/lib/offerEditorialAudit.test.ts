import { describe, expect, it } from "vitest";
import { isProductEditorialAuditConflictTargetUnavailable } from "@/lib/offerEditorial";

describe("product editorial audit compatibility", () => {
  it("falls back when production lacks the idempotency unique constraint", () => {
    expect(isProductEditorialAuditConflictTargetUnavailable({
      message: "there is no unique or exclusion constraint matching the ON CONFLICT specification",
    })).toBe(true);
    expect(isProductEditorialAuditConflictTargetUnavailable({
      message: "column idempotency_key does not exist",
    })).toBe(true);
    expect(isProductEditorialAuditConflictTargetUnavailable({
      message: "permission denied",
    })).toBe(false);
  });
});
