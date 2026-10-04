import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { leafletIssues, leafletIsPublic, leafletPublication, parseOfferCorrection, parseOfferExtras, processingStatusForPublication } from "@/lib/adminP0";

describe("admin P0 publication", () => {
  it("hides drafts and archives from the public catalog", () => {
    expect(leafletPublication("draft")).toBe("draft");
    expect(leafletPublication("archived")).toBe("archived");
    expect(leafletPublication("downloaded")).toBe("published");
    expect(leafletIsPublic("downloaded")).toBe(true);
    expect(leafletIsPublic("draft")).toBe(false);
    expect(leafletIsPublic("archived")).toBe(false);
    expect(processingStatusForPublication("published")).toBe("downloaded");
  });

  it("flags a leaflet that is about to expire or has no file", () => {
    const issues = leafletIssues([
      {
        id: "a",
        title: "Lidl",
        retailerId: "lidl",
        validTo: "2026-10-05",
        hasCover: false,
        hasPdfFile: true,
        processingStatus: "downloaded",
      },
      {
        id: "b",
        title: "Penny",
        retailerId: "penny",
        validTo: "2026-10-20",
        hasCover: true,
        hasPdfFile: false,
        processingStatus: "draft",
      },
    ], "2026-10-04");
    expect(issues.map((issue) => issue.kind)).toEqual(["missing-cover", "expiring", "draft", "missing-pdf"]);
  });

  it("keeps draft and archived leaflets out of the public catalog function", () => {
    const sql = fs.readFileSync(path.join(process.cwd(), "sql/20261004_admin_p0_publication_and_audit.sql"), "utf8");
    expect(sql).toContain("'draft','archived'");
    expect(sql).toContain("admin_change_log");
  });

  it("rejects a negative price and accepts a correction", () => {
    expect(parseOfferCorrection({
      offerId: "offer-1",
      title: "Mléko 1 l",
      price: "24,90",
      validFrom: "2026-10-04",
      validTo: "2026-10-10",
    }).ok).toBe(true);
    expect(parseOfferCorrection({
      offerId: "offer-1",
      title: "Mléko",
      price: "-1",
      validFrom: "2026-10-04",
      validTo: "2026-10-10",
    }).ok).toBe(false);
  });

  it("keeps an empty description and accepts an https image", () => {
    expect(parseOfferExtras({ description: "  ", imageUrl: "" })).toEqual({ ok: true, description: null, imageUrl: null });
    expect(parseOfferExtras({ description: "Čerstvé mléko", imageUrl: "https://cdn.example/mleko.jpg" }).ok).toBe(true);
    expect(parseOfferExtras({ description: "x", imageUrl: "note-an-url" }).ok).toBe(false);
  });
});
