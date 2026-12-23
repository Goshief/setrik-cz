import { describe, expect, it } from "vitest";
import { decideSeoIdentity, type IdentityEvidence } from "./publicSeoImportPolicy";

const base: IdentityEvidence = { confirmedProductIds: [], possibleProductIds: [], identityKey: "example", completeIdentity: true, noveltyVerified: false };
describe("SEO import identity policy", () => {
  it("reuses confirmed identity", () => {
    expect(decideSeoIdentity({ ...base, confirmedProductIds: ["p1"], possibleProductIds: ["p1"] })).toEqual({ kind: "existing", productId: "p1" });
  });
  it("requires independently verified novelty", () => {
    expect(decideSeoIdentity(base)).toEqual({ kind: "review" });
    expect(decideSeoIdentity({ ...base, noveltyVerified: true })).toEqual({ kind: "new", identityKey: "example" });
  });
  it("does not create duplicates when a candidate exists", () => {
    expect(decideSeoIdentity({ ...base, noveltyVerified: true, possibleProductIds: ["p1"] })).toEqual({ kind: "review" });
  });
  it("rejects conflicting and incomplete identities", () => {
    expect(decideSeoIdentity({ ...base, confirmedProductIds: ["p1", "p2"] })).toEqual({ kind: "review" });
    expect(decideSeoIdentity({ ...base, noveltyVerified: true, completeIdentity: false })).toEqual({ kind: "review" });
  });
});
