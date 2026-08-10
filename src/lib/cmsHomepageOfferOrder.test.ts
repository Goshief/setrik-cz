import { describe, expect, it } from "vitest";
import {
  applyHomepageOfferOrder,
  parseHomepageOfferOrder,
  validateHomepageOfferOrderPayload,
} from "@/lib/cmsHomepageOfferOrder";
import { validateContentWrite } from "@/lib/cmsValidation";

describe("homepage offer order", () => {
  it("normalizes and rejects duplicate offer ids", () => {
    expect(parseHomepageOfferOrder('{"version":1,"offerIds":[1," 2 "]}')).toEqual({
      version: 1,
      offerIds: ["1", "2"],
    });
    expect(validateHomepageOfferOrderPayload({ version: 1, offerIds: ["1", "1"] }).ok).toBe(false);
  });

  it("pins configured offers in exact order and preserves the remaining ranking", () => {
    const items = [{ id: "a" }, { id: "b" }, { id: "c" }, { id: "d" }];
    expect(applyHomepageOfferOrder(items, ["d", "b"], (item) => item.id)).toEqual([
      { id: "d" },
      { id: "b" },
      { id: "a" },
      { id: "c" },
    ]);
  });

  it("is registered as one validated CMS write", () => {
    expect(validateContentWrite({
      contentKey: "home.offer_order",
      action: "publish",
      value: '{"version":1,"offerIds":["offer-2","offer-1"]}',
    }).value).toBe('{"version":1,"offerIds":["offer-2","offer-1"]}');
  });
});
