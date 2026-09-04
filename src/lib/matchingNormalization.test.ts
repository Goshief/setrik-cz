import { describe, expect, it } from "vitest";
import {
  normalizeMatchingQuantity,
  normalizeMatchingText,
  quantitiesMatch,
} from "@/lib/matchingNormalization";

describe("matchingNormalization", () => {
  it("normalizuje českou diakritiku, interpunkci a desetinnou čárku", () => {
    expect(normalizeMatchingText("  Coca-Cola 1,5 L  ")).toBe("coca cola 1.5 l");
    expect(normalizeMatchingText("Jihočeské máslo")).toBe("jihoceske maslo");
    expect(normalizeMatchingText("Rajčata Nelinka, Strabena")).toBe(
      "rajcata nelinka strabena",
    );
  });

  it("sjednotí hmotnost a objem do kg/l", () => {
    expect(normalizeMatchingQuantity(100, "g")).toEqual({ value: 0.1, unit: "kg" });
    expect(normalizeMatchingQuantity(0.1, "kg")).toEqual({ value: 0.1, unit: "kg" });
    expect(normalizeMatchingQuantity(500, "ml")).toEqual({ value: 0.5, unit: "l" });
    expect(normalizeMatchingQuantity(2, "ks")).toEqual({ value: 2, unit: "ks" });
  });

  it("odmítá neznámé nebo nesmyslné množství", () => {
    expect(normalizeMatchingQuantity(0, "kg")).toBeNull();
    expect(normalizeMatchingQuantity(1, "baleni")).toBeNull();
  });

  it("porovnává množství až po normalizaci", () => {
    expect(
      quantitiesMatch(
        normalizeMatchingQuantity(100, "g"),
        normalizeMatchingQuantity(0.1, "kg"),
      ),
    ).toBe(true);
    expect(
      quantitiesMatch(
        normalizeMatchingQuantity(1, "l"),
        normalizeMatchingQuantity(1, "kg"),
      ),
    ).toBe(false);
  });
});
