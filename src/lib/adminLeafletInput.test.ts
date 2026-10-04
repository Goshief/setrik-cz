import { describe, expect, it } from "vitest";
import { parseAdminLeafletInput } from "@/lib/adminLeafletInput";

const base = {
  retailerId: "penny",
  title: "Penny akční leták",
  validFrom: "2026-10-01",
  validTo: "2026-10-07",
  pdfUrl: "",
  hasPdfFile: true,
};

describe("parseAdminLeafletInput", () => {
  it("accepts an uploaded PDF for any supported retailer", () => {
    const result = parseAdminLeafletInput(base);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.draft).toMatchObject({
      retailerId: "penny",
      validFrom: "2026-10-01",
      validTo: "2026-10-07",
      sourceUrl: null,
      filename: "Penny akční leták.pdf",
    });
  });

  it("accepts an official Lidl PDF link without a file", () => {
    const result = parseAdminLeafletInput({
      ...base,
      retailerId: "lidl",
      hasPdfFile: false,
      pdfUrl: "https://assets.leaflets.schwarz/leaflets/pdfs/abc/letak.pdf",
    });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.draft.sourceUrl).toContain("assets.leaflets.schwarz");
  });

  it("keeps the existing PDF when an edit does not replace it", () => {
    const result = parseAdminLeafletInput({ ...base, hasPdfFile: false, pdfUrl: "", keepExistingPdf: true });
    expect(result.ok).toBe(true);
  });

  it("rejects a random PDF link and a reversed date range", () => {
    expect(parseAdminLeafletInput({ ...base, hasPdfFile: false, pdfUrl: "https://evil.example/letak.pdf" }).ok).toBe(false);
    expect(parseAdminLeafletInput({ ...base, validFrom: "2026-10-08", validTo: "2026-10-01" }).ok).toBe(false);
    expect(parseAdminLeafletInput({ ...base, retailerId: "unknown" }).ok).toBe(false);
  });
});
