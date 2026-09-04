import { describe, expect, it } from "vitest";
import { parseShoppingListOffersPayload } from "./shoppingListOffersLive";

describe("parseShoppingListOffersPayload", () => {
  it("accepts a catalog array", () => {
    const offers = parseShoppingListOffersPayload({
      offers: [{ id: "1", extracted_name: "Máslo" }],
    });
    expect(offers).toHaveLength(1);
    expect(offers?.[0]?.extracted_name).toBe("Máslo");
  });

  it("rejects missing or invalid payloads", () => {
    expect(parseShoppingListOffersPayload(null)).toBeNull();
    expect(parseShoppingListOffersPayload({ offers: "nope" })).toBeNull();
    expect(parseShoppingListOffersPayload({})).toBeNull();
  });
});
