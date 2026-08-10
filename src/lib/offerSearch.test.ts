import { describe, expect, it } from "vitest";
import { sanitizeOfferSearchInput } from "./offerSearch";

describe("sanitizeOfferSearchInput", () => {
  it("normalizes surrounding and repeated whitespace", () => {
    expect(sanitizeOfferSearchInput("  čerstvé   mléko  ")).toBe("čerstvé mléko");
  });

  it("returns a safe empty value for whitespace-only input", () => {
    expect(sanitizeOfferSearchInput(" \t\n ")).toBe("");
  });

  it("preserves case and Czech diacritics for PostgREST ILIKE", () => {
    expect(sanitizeOfferSearchInput("  MÁSLO  ")).toBe("MÁSLO");
  });

  it("removes LIKE control characters", () => {
    expect(sanitizeOfferSearchInput(String.raw`  100%_\\ máslo  `)).toBe("100 máslo");
  });
});
