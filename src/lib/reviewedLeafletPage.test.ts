import { describe, expect, it } from "vitest";
import { reviewedPage } from "./reviewedLeafletPage";
import { pinStyle } from "./leafletPins";

const id="46173583-a52c-46b1-9c40-21315df2537a";
describe("reviewed Lidl cover",()=>{
  it("isolates editions and publication dates",()=>{
    expect(reviewedPage("another","2026-12-17")).toEqual([]);
    expect(reviewedPage(id,"2026-12-16")).toEqual([]);
    expect(reviewedPage(id,"2026-12-21")).toEqual([]);
  });
  it("keeps all eight targets distinct and preserves terms",()=>{
    const rows=reviewedPage(id,"2026-12-17");
    expect(new Set(rows.map(r=>r.id)).size).toBe(8);
    expect(rows.filter(r=>r.card).map(r=>r.price)).toEqual([69.9]);
    expect(rows[1].pack).toBe("5 kg");
    expect(rows.filter(r=>r.until==="2026-12-24")).toHaveLength(2);
    for(const row of rows){
      expect(row.others).toEqual([]);
      const [x,y,a,b]=row.box!;
      for(const width of [390,830]){
        const s=width/601.095;
        expect(pinStyle(row.box,{width,height:1001.82*s,
          convertToViewportRectangle:([x,y,a,b])=>[x*s,(1001.82-y)*s,a*s,(1001.82-b)*s]})).not.toBeNull();
      }
      expect(rows.filter(r=>{
        const [l,u,v,w]=r.box!;
        return l<a && v>x && u<b && w>y;
      })).toEqual([row]);
    }
  });
});
