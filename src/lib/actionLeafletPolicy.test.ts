import { describe, expect, it } from "vitest";
import { isActionLeaflet, leafletTitleValidity } from "@/lib/actionLeafletPolicy";
import { parseActiveLeaflet } from "@/lib/activeLeaflet";
import { parseSchwarzOverview } from "@/lib/officialLeafletCatalog";

const row = (filename: string, retailer = "lidl") => ({
  id: "11111111-1111-4111-8111-111111111111", retailer_id: retailer, filename,
  valid_from: "2026-10-02", valid_to: "2026-10-11", has_stored_document: true,
});

describe("action leaflet policy", () => {
  it("rejects catalogs and supplementary publications", () => {
    for (const title of ["Spotřební zboží", "Hity týdne se slevou", "Dalších 130 cen v klidu", "Akční katalog", "Magazín"])
      expect(isActionLeaflet("lidl", title)).toBe(false);
    expect(isActionLeaflet("kaufland", "Kaufland další nabídka")).toBe(false);
    expect(isActionLeaflet("lidl", "Akční leták OD PONDĚLÍ")).toBe(true);
    expect(isActionLeaflet("kaufland", "Kaufland hypermarket")).toBe(true);
  });

  it("reads Czech ranges and the year boundary without accepting invalid dates", () => {
    expect(leafletTitleValidity("5. 10. - 7. 10. 2026")).toEqual({ validFrom: "2026-10-05", validTo: "2026-10-07" });
    expect(leafletTitleValidity("28.12.2026 – 03.01.2027")).toEqual({ validFrom: "2026-12-28", validTo: "2027-01-03" });
    expect(leafletTitleValidity("28.12. – 03.01.2027")).toEqual({ validFrom: "2026-12-28", validTo: "2027-01-03" });
    expect(leafletTitleValidity("31.02.2026 - 04.03.2026")).toBe(null);
  });

  it("corrects publication dates in legacy rows and includes the final offer day", () => {
    const monday = row("Akční leták OD PONDĚLÍ 5. 10. - 7. 10. 2026.pdf");
    expect(parseActiveLeaflet(monday, "2026-10-04")).toBe(null);
    expect(parseActiveLeaflet(monday, "2026-10-07")?.validFrom).toBe("2026-10-05");
    expect(parseActiveLeaflet(monday, "2026-10-07")?.validTo).toBe("2026-10-07");
    expect(parseActiveLeaflet(monday, "2026-10-08")).toBe(null);
    expect(parseActiveLeaflet(row("Akční leták OD ČTVRTKA 8. 10. - 11. 10. 2026.pdf"), "2026-10-07")).toBe(null);
    expect(parseActiveLeaflet(row("Dalších 130 cen v klidu.pdf"), "2026-10-07")).toBe(null);
  });

  it("uses the narrower official title period and rejects non-action discoveries", () => {
    const flyer = { id: "weekly", isActive: true, startDate: "2026-10-02", offerStartDate: "2026-10-05", offerEndDate: "2026-10-11", name: "Akční leták OD PONDĚLÍ", title: "5. 10. - 7. 10. 2026", pdfUrl: "https://assets.leaflets.schwarz/weekly.pdf" };
    expect(parseSchwarzOverview("lidl", { flyers: [flyer] }, "2026-10-07")[0]?.validTo).toBe("2026-10-07");
    expect(parseSchwarzOverview("lidl", { flyers: [flyer] }, "2026-10-08")).toHaveLength(0);
    expect(parseSchwarzOverview("lidl", { flyers: [{ ...flyer, name: "Spotřební zboží" }] }, "2026-10-07")).toHaveLength(0);
  });
});
