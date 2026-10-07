import { describe, expect, it } from "vitest";
import { selectHomeLeaflets } from "@/lib/homeLeaflets";
import type { ActiveLeaflet } from "@/lib/activeLeaflet";

function leaflet(retailerId: string, title: string, patch: Partial<ActiveLeaflet> = {}): ActiveLeaflet {
  return { id:"11111111-1111-4111-8111-111111111111",retailerId,retailerName:retailerId,title,
    validFrom:"2026-10-02",validTo:"2026-10-13",validLabel:"wrong legacy dates",pageCount:null,
    coverHref:null,href:"/letaky/11111111-1111-4111-8111-111111111111",sourceUrl:null,
    mimeKind:"pdf",hasStoredDocument:true,...patch };
}
describe("homepage current action leaflets", () => {
  it("reproduces the screenshot and excludes the supplement and tomorrow's Lidl", () => {
    const rows=[
      leaflet("kaufland","Kaufland další nabídka 07.10.2026 - 03.11.2026.pdf",{pageCount:100}),
      leaflet("kaufland","Kaufland akční leták 07.10.2026 - 13.10.2026.pdf"),
      leaflet("lidl","Akční leták OD ČTVRTKA 8. 10. - 11. 10. 2026.pdf",{pageCount:100}),
      leaflet("lidl","Akční leták OD PONDĚLÍ 5. 10. - 7. 10. 2026.pdf"),
    ];
    const current=selectHomeLeaflets(rows,"2026-10-07");
    expect(current.map(x=>x.title)).toEqual(["Kaufland akční leták 07.10.2026 - 13.10.2026","Akční leták OD PONDĚLÍ 5. 10. - 7. 10. 2026"]);
    expect(current[0].validFrom).toBe("2026-10-07");
    expect(current[1].validTo).toBe("2026-10-07");
    const tomorrow=selectHomeLeaflets(rows,"2026-10-08");
    expect(tomorrow.find(x=>x.retailerId==="lidl")?.title).toContain("ČTVRTKA");
  });
  it("prefers the main weekly leaflet to a larger alternate edition", () => {
    const current=selectHomeLeaflets([
      leaflet("kaufland","Kaufland hypermarket 07.10.2026 - 13.10.2026.pdf",{pageCount:80}),
      leaflet("kaufland","Kaufland akční leták 07.10.2026 - 13.10.2026.pdf",{pageCount:20}),
    ],"2026-10-07");
    expect(current).toHaveLength(1);
    expect(current[0].title).toContain("akční leták");
  });
  it("can show all nine supported stores", () => {
    const stores=["albert","billa","globus","kaufland","lidl","penny","rossmann","tesco","teta"];
    expect(selectHomeLeaflets(stores.map(id=>leaflet(id,`${id} akční leták 07.10.2026 - 13.10.2026.pdf`)),"2026-10-07")).toHaveLength(9);
  });
});
