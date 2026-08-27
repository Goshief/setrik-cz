import { describe, expect, it } from "vitest";
import type { PriceHistorySnapshot } from "@/lib/offerPriceHistory";
import { buildOfferPriceInsight } from "@/lib/offerPriceInsight";
function s(id:string,date:string,price:number):PriceHistorySnapshot{return{offersRawId:id,importId:null,storeId:"lidl",entityKey:"maslo",entityType:"product_family_key",capturedAt:`${date}T08:00:00Z`,currency:"CZK",trackedPrice:price,metric:"effective_price"}}
describe("buildOfferPriceInsight",()=>{
  it("nepředstírá doporučení z jediného snapshotu",()=>{
    const r=buildOfferPriceInsight([s("1","2026-08-01",49.9)],49.9);
    expect(r.recommendation).toBe("collecting"); expect(r.confidence).toBe("none");
  });
  it("počítá denní minimum, minimum a medián",()=>{
    const r=buildOfferPriceInsight([s("1","2026-07-01",55),s("2","2026-07-15",60),s("3","2026-07-15",58),s("4","2026-08-01",50)],50);
    expect(r.observationDays).toBe(3); expect(r.minimumPrice).toBe(50);
    expect(r.medianPrice).toBe(55); expect(r.recommendation).toBe("buy");
  });
  it("doporučí počkat jen nad historickým mediánem",()=>{
    const r=buildOfferPriceInsight([s("1","2026-06-01",50),s("2","2026-06-20",55),s("3","2026-07-10",58),s("4","2026-08-01",70)],70);
    expect(r.confidence).not.toBe("none"); expect(r.recommendation).toBe("wait");
  });
  it("zásobu povolí jen s explicitní vhodností",()=>{
    const h=[s("1","2026-04-01",50),s("2","2026-05-01",52),s("3","2026-06-01",51),s("4","2026-07-01",50),s("5","2026-08-01",50)];
    expect(buildOfferPriceInsight(h,50).recommendation).toBe("buy");
    expect(buildOfferPriceInsight(h,50,{stockUpEligible:true}).recommendation).toBe("stock_up");
  });
  it("deduplikuje totožný snapshot",()=>{
    const row=s("1","2026-08-01",49.9), r=buildOfferPriceInsight([row,row],49.9);
    expect(r.snapshotCount).toBe(1); expect(r.recommendation).toBe("collecting");
  });
});
