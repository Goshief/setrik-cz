import {it,expect} from "vitest";
import {verifiedFlyerOffers} from "./verifiedFlyerOffers";
import {reviewedPage} from "./reviewedLeafletPage";
import {filterAndPaginateAkceOffers,DEFAULT_AKCE_FILTERS,buildAkceProductCards} from "./akceOffersPage";
it("shows only valid verified pins with matching prices and separate cards",()=>{
  const day="2026-12-20";
  const offers=verifiedFlyerOffers(day);
  const page=filterAndPaginateAkceOffers(offers,DEFAULT_AKCE_FILTERS,day);
  expect(page.offers).toHaveLength(9);
  expect(Object.keys(buildAkceProductCards(page))).toHaveLength(9);
  for(const o of offers){
    const params=new URL(o.verifiedPath,"https://setrik.cz").searchParams;
    const target=reviewedPage(String(o.leaflet_id),day,Number(params.get("strana"))).find(p=>p.id===params.get("polozka"));
    expect(target?.price).toBe(o.price_total);
    expect(target?.name).toBe(o.extracted_name);
  }
  expect(verifiedFlyerOffers(day,offers)).toHaveLength(0);
  expect(verifiedFlyerOffers("2026-12-21")).toHaveLength(2);
  expect(verifiedFlyerOffers("2026-12-25")).toHaveLength(0);
});
