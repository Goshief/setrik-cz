import { describe, expect, it } from "vitest";
import { kauflandCoverPage, reviewedPage } from "./reviewedLeafletPage";
import { productPinStyles, type PageViewport } from "./leafletPins";

const id="2e14c8ea-82d7-4d88-b0a5-b40fdb046c96";
const viewport:PageViewport={
  width:595,height:842,
  convertToViewportRectangle:([x1,y1,x2,y2])=>[x1,842-y1,x2,842-y2],
};

describe("Kaufland page 1 uses the Lidl reviewed-cover navigation pattern",()=>{
  it("provides eight separate unapproved navigation hints, never priced offers",()=>{
    const rows=reviewedPage(id,"2026-12-31",1);
    expect(rows).toHaveLength(8);
    expect(new Set(rows.map(x=>x.id)).size).toBe(8);
    expect(rows.every(x=>x.page===1&&x.hint&&x.price===0)).toBe(true);
    expect(rows.map(x=>x.name)).toContain("Rajčata mini Roma");
    expect(rows.map(x=>x.name)).toContain("Lay's Chipsy");
    const styles=productPinStyles(rows,viewport);
    expect(styles).toHaveLength(8);
    for(const style of styles){
      expect(style).not.toBeNull();
      expect(parseFloat(style!.width)).toBeGreaterThan(0);
      expect(parseFloat(style!.height)).toBeGreaterThan(0);
    }
  });
  it("does not publish hints outside the leaflet validity or on other pages",()=>{
    expect(kauflandCoverPage(id,"2027-01-06",1)).toEqual([]);
    expect(kauflandCoverPage(id,"2026-12-31",2)).toEqual([]);
    expect(kauflandCoverPage("46173583-a52c-46b1-9c40-21315df2537a","2026-12-31",1)).toEqual([]);
  });
});
