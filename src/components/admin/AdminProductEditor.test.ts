import { describe, expect, it } from "vitest";
import {
  filterImagePickerItemsForManualSearch,
  imagePickerManualNotice,
  type ImagePickerItem,
} from "./AdminProductEditor";

function image(overrides: Partial<ImagePickerItem>): ImagePickerItem {
  return {
    id: overrides.id ?? "storage:brokolice.png",
    imageUrl: overrides.imageUrl ?? "https://example.test/brokolice.png",
    storageKey: overrides.storageKey ?? "brokolice.png",
    label: overrides.label ?? "Brokolice",
    readableName: overrides.readableName ?? "Brokolice",
    canonicalType: overrides.canonicalType ?? "brokolice",
    aliases: overrides.aliases ?? ["brok"],
    searchKeywords: overrides.searchKeywords ?? ["zelenina"],
    negativeAliases: overrides.negativeAliases ?? [],
    altText: overrides.altText ?? "Brokolice",
    source: overrides.source ?? "product-types-storage",
    score: overrides.score ?? 0.2,
    reasons: overrides.reasons ?? [],
    rejectedReasons: overrides.rejectedReasons ?? [],
    recommended: overrides.recommended ?? false,
  };
}

describe("AdminProductEditor image picker fallback", () => {
  it("keeps confident matches first", () => {
    const confident = image({
      id: "storage:mleko.png",
      storageKey: "mleko.png",
      readableName: "Mleko",
      canonicalType: "mleko",
      score: 0.95,
      recommended: true,
    });
    const weak = image({ score: 0.25, recommended: false });

    const result = filterImagePickerItemsForManualSearch([weak, confident], "mleko");

    expect(imagePickerManualNotice([weak, confident])).toBeNull();
    expect(result.items[0]).toBe(confident);
    expect(result.broadened).toBe(false);
  });

  it("shows weak candidates when no confident match exists", () => {
    const weak = image({ score: 0.24, recommended: false });

    const result = filterImagePickerItemsForManualSearch([weak], "");

    expect(imagePickerManualNotice([weak])).toBe(
      "Nenalezen jistý match. Vyber obrázek ručně.",
    );
    expect(result.items).toEqual([weak]);
    expect(result.broadened).toBe(true);
  });

  it("falls back to broader results when the edited manual query has no hit", () => {
    const brokolice = image({ storageKey: "brokolice.png", readableName: "Brokolice" });
    const banan = image({
      id: "storage:banan.png",
      storageKey: "banan.png",
      readableName: "Banan",
      canonicalType: "banan",
      score: 0.1,
    });

    const result = filterImagePickerItemsForManualSearch([brokolice, banan], "xyz-neexistuje");

    expect(result.items.map((item) => item.storageKey)).toEqual([
      "brokolice.png",
      "banan.png",
    ]);
    expect(result.broadened).toBe(true);
  });

  it("handles an empty bucket without a dead-end product-specific message", () => {
    const result = filterImagePickerItemsForManualSearch([], "neznamy produkt");

    expect(imagePickerManualNotice([])).toBe(
      "Nenalezen jistý match. Vyber obrázek ručně.",
    );
    expect(result.items).toEqual([]);
    expect(result.broadened).toBe(false);
  });
});
