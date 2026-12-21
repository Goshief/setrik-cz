import { describe, expect, it } from "vitest";
import { preferredProductImageObjectNames } from "./productImageGallery";

describe("preferred product image object names", () => {
  it("uses a single existing WebP for the PNG/WebP pair", () => {
    expect(preferredProductImageObjectNames([
      { name: "banan.png" }, { name: "banan.webp" }, { name: "maslo.png" },
      { name: "Croissant.png" }, { name: "Croissant.webp" },
      { name: "banan.webp" }, { name: "folder" },
    ])).toEqual(["banan.webp", "maslo.png", "Croissant.webp"]);
  });
  it("does not invent missing WebP or conflate distinct object names", () => {
    expect(preferredProductImageObjectNames([
      { name: "custom.png" }, { name: "Custom.webp" }, { name: "custom.jpg" },
      { name: "custom-other.webp" },
    ])).toEqual(["custom.png", "Custom.webp", "custom.jpg", "custom-other.webp"]);
  });
  it("does not remove a standalone WebP", () => {
    expect(preferredProductImageObjectNames([{ name: "brand.webp" }])).toEqual(["brand.webp"]);
  });
});
