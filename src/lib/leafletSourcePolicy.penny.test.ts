import { describe, expect, it } from "vitest";
import { allowedPdfSource } from "./leafletSourcePolicy";

describe("Penny official PDF source", () => {
  const root = "https://files.rewe.co.at/PennyIntLeaflet/CZ/";
  it.each(["16_12_2026_vc", "27_12_2026_silvestr_qpalym", "03_01_2027_novy-tyden"])("resolves %s", (issue) => {
    expect(allowedPdfSource(root + issue + "/")?.href).toBe(root + issue + "/files/assets/common/downloads/" + issue.slice(0, 10) + ".pdf");
  });
  it.each([
    "http://files.rewe.co.at/PennyIntLeaflet/CZ/27_12_2026_vc",
    "https://files.rewe.co.at.evil.example/PennyIntLeaflet/CZ/27_12_2026_vc",
    "https://user@files.rewe.co.at/PennyIntLeaflet/CZ/27_12_2026_vc",
    "https://files.rewe.co.at:444/PennyIntLeaflet/CZ/27_12_2026_vc",
    root + "27_12_2026_vc/../secret",
    root + "27_12_2026_vc/other.pdf",
  ])("rejects %s", (url) => expect(allowedPdfSource(url)).toBeNull());
  it("preserves Lidl PDF policy", () => {
    expect(allowedPdfSource("https://assets.leaflets.schwarz/example.pdf")?.href).toBe("https://assets.leaflets.schwarz/example.pdf");
  });
});
