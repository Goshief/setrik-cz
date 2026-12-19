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
      expect(row.others.every(p=>p.store!=="Lidl" && p.price>0)).toBe(true);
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

it("opens the same grape pack in all five issues and hides expired peers",()=>{
  const today="2026-12-18";
  const grapes=reviewedPage(id,today)[2];
  expect(grapes.others.map(p=>p.price).sort()).toEqual([44.9,44.9,49.9,49.9]);
  for(const p of grapes.others){
    const url=new URL(p.href!,"https://setrik.cz");
    const doc=url.pathname.split("/").pop()!;
    const item=reviewedPage(doc,today,Number(url.searchParams.get("strana"))).find(r=>r.id===url.searchParams.get("polozka"));
    expect(item?.price).toBe(p.price);
    expect(item?.others).toHaveLength(4);
    expect(reviewedPage(doc,"2026-12-21","all").flatMap(o=>o.others)).toEqual([]);
  }
});

it("keeps single-store prices, memberships and Albert issues separate",()=>{
  const day="2026-12-19";
  const third=reviewedPage(id,day,3);
  expect(third.find(r=>r.name.includes("Camembert"))?.price).toBe(79.9);
  expect(third.find(r=>r.name.includes("SEKT"))?.card).toBe(true);
  expect(reviewedPage(id,day,15).filter(r=>r.price)).toHaveLength(6);
  const current=reviewedPage("0785a44e-e087-4872-854b-ab5f55a770ff",day);
  expect(current.filter(r=>r.price)).toHaveLength(12);
  const next="5d703c68-13ba-4282-a086-738830750efb";
  expect(reviewedPage(next,day)).toEqual([]);
  expect(reviewedPage(next,"2026-12-21").filter(r=>r.storeId==="albert")).toHaveLength(12);
});
