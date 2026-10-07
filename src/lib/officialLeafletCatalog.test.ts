import { describe, expect, it } from "vitest";
import { allowedCoverSource, allowedPdfSource } from "@/lib/leafletSourcePolicy";
import {
  missingOfficialRetailers,
  parseAlbertLeaflets,
  parseSchwarzOverview,
} from "@/lib/officialLeafletCatalog";

const TODAY = "2026-10-04";

describe("official leaflet catalog", () => {
  it("keeps only action leaflets whose offers are valid today", () => {
    const lidl = parseSchwarzOverview("lidl", {
      flyers: [
        flyer("current", "2026-09-25", "2026-10-04", "2026-10-01", "2026-10-04", "Akční leták OD ČTVRTKA", "1. 10. - 4. 10. 2026"),
        flyer("next", "2026-10-02", "2026-10-11", "2026-10-05", "2026-10-11", "Akční leták OD PONDĚLÍ", "5. 10. - 7. 10. 2026"),
        flyer("old", "2026-09-01", "2026-09-15", "2026-09-01", "2026-09-15", "Starý", "1. 9. - 15. 9. 2026"),
        flyer("future", "2026-10-10", "2026-10-16", "2026-10-12", "2026-10-16", "Později", "12. 10. - 16. 10. 2026"),
        { ...flyer("huge", "2026-10-01", "2026-10-06", "2026-10-01", "2026-10-06", "Velký", "1. 10. - 6. 10. 2026"), fileSize: 60 * 1024 * 1024 },
        { ...flyer("foreign", "2026-10-01", "2026-10-06", "2026-10-01", "2026-10-06", "Cizí", "1. 10."), pdfUrl: "https://evil.example/letak.pdf" },
      ],
    }, TODAY);

    expect(lidl.map((item) => item.internalLeafletKey)).toEqual(["lidl:current"]);
    expect(lidl[0]?.validFrom).toBe("2026-10-01");
    expect(lidl[0]?.validTo).toBe("2026-10-04");
    expect(allowedPdfSource(lidl[0]?.sourceUrl)?.hostname).toBe("assets.leaflets.schwarz");
    expect(allowedCoverSource(lidl[0]?.coverUrl)?.hostname).toBe("imgproxy.leaflets.schwarz");
  });

  it("names Kaufland variants from the official viewer path", () => {
    const items = parseSchwarzOverview("kaufland", {
      flyers: [
        flyer("weekly", "2026-09-27", "2026-10-06", "2026-09-30", "2026-10-06", "Kaufland", "30.09.2026 - 06.10.2026", "https://leaflets.kaufland.com/cz-CZ/CZ_cs_KDZ_1000_CZ40-LFT/ar/1000"),
        flyer("hyper", "2026-09-27", "2026-10-06", "2026-09-30", "2026-10-06", "Kaufland", "30.09.2026 - 06.10.2026", "https://leaflets.kaufland.com/cz-CZ/CZ_cs_Hyper1_1000_CZ40-CL1/ar/1000"),
      ],
    }, TODAY);
    expect(items.map((item) => item.filename)).toEqual([
      "Kaufland akční leták 30.09.2026 - 06.10.2026.pdf",
      "Kaufland hypermarket 30.09.2026 - 06.10.2026.pdf",
    ]);
  });

  it("reads the current Albert hypermarket and supermarket leaflets", () => {
    const html = `"Leaflet:3382786":{"__typename":"Leaflet","id":"3382786","isDefault":true,"validityStartDateFormatted":"30.09.2026","validityEndDateFormatted":"06.10.2026","validityEndDate":"06/10/2026 21:59:59","title":"Albert - 40HM_akcni_letak","locationType":"HYPERMARKET","viewUrl":"https://letaky.albert.cz/40hm_akcni_letak/","imageUrl":"https://letaky.albert.cz/40hm_akcni_letak/cover_page.jpg?ts=1\\u0026size=at600","downloadUrl":"https://view.publitas.com/90263/3382786/pdfs/5ee5b44d-c381-468f-b18e-a14941c835c4.pdf","documentType":"LEAFLET"} "Leaflet:9":{"__typename":"Leaflet","id":"9","isDefault":false,"validityStartDateFormatted":"30.09.2026","validityEndDateFormatted":"06.10.2026","validityEndDate":"06/10/2026 21:59:59","title":"old","locationType":"SUPERMARKET","viewUrl":"https://letaky.albert.cz/x/","imageUrl":"https://letaky.albert.cz/x/cover_page.jpg","downloadUrl":"https://view.publitas.com/90263/9/pdfs/aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee.pdf","documentType":"LEAFLET"}`;
    const items = parseAlbertLeaflets(html, TODAY);
    expect(items).toHaveLength(1);
    expect(items[0]).toMatchObject({
      retailerId: "albert",
      internalLeafletKey: "albert:3382786",
      filename: "Albert hypermarket 30.09.2026–06.10.2026.pdf",
      validFrom: "2026-09-30",
      validTo: "2026-10-06",
    });
    expect(items[0]?.coverUrl).toBe("https://letaky.albert.cz/40hm_akcni_letak/cover_page.jpg?ts=1&size=at600");
    expect(allowedCoverSource(items[0]?.coverUrl)?.hostname).toBe("letaky.albert.cz");
  });

  it("asks only for retailers that are absent from the current catalog", () => {
    expect(missingOfficialRetailers(["lidl"])).toEqual(["albert", "billa", "globus", "kaufland", "penny", "rossmann", "tesco", "teta"]);
    expect(missingOfficialRetailers(["albert", "billa", "globus", "kaufland", "lidl", "penny", "rossmann", "tesco", "teta"])).toEqual([]);
  });
});

function flyer(
  id: string,
  startDate: string,
  endDate: string,
  offerStartDate: string,
  offerEndDate: string,
  name: string,
  title: string,
  flyerUrlAbsolute = "https://www.lidl.cz/l/cs/letak/example",
) {
  return {
    id,
    name,
    title,
    isActive: true,
    pdfUrl: `https://assets.leaflets.schwarz/leaflets/pdfs/${id}/letak.pdf`,
    fileSize: 1024,
    publicThumbnail: `https://imgproxy.leaflets.schwarz/token/rs:fit:400:400:1/g:no/${id}.jpg`,
    flyerUrlAbsolute,
    startDate,
    endDate,
    offerStartDate,
    offerEndDate,
  };
}

