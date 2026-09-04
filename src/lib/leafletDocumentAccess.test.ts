import { describe, expect, it } from "vitest";
import {
  contentTypeForLeaflet,
  coverCandidatePaths,
} from "./leafletDocumentAccess";

describe("leaflet document access", () => {
  it("odvodí content-type z názvu souboru", () => {
    expect(contentTypeForLeaflet("pdf", "letak.pdf", null)).toBe("application/pdf");
    expect(contentTypeForLeaflet("image", "cover.webp", null)).toBe("image/webp");
  });

  it("navrhne možné cover cesty vedle PDF, ale nepředstírá produktový obrázek", () => {
    expect(coverCandidatePaths("lidl/2026-w36.pdf")).toContain("lidl/cover.webp");
    expect(coverCandidatePaths("lidl/2026-w36.pdf")).toContain("lidl/2026-w36.webp");
  });
});
