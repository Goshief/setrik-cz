import {categoryGroups} from "./homeCategoryOrder";
import {it,expect} from "vitest";
import {toPin,evidenceOffers} from "./catalogEvidence";
import {filterAndPaginateAkceOffers,DEFAULT_AKCE_FILTERS,buildAkceProductCards} from "./akceOffersPage";

const day="2026-12-20";
const row={id:"5d3190b5-dc69-44bf-84ed-4ac901ce008b",retailer_id:"billa",
  leaflet_id:"aa29959c-7be6-453a-aa5a-d708bd6f9781",page_no:30,product_name:"Starbucks Zrnková káva",
  source_bbox:{x:111,y:247.7,width:131.5,height:138},qty:450,unit:"g",price_sale:319.9,starts:"2026-12-16",ends:"2026-12-24"};
it("links a verified price to the existing flyer pin without duplicating cards",()=>{
  const offers=evidenceOffers([row,row],day,[]);
  expect(offers).toHaveLength(1);
  expect(toPin({...row,selection:"více druhů"},day)?.pack).toBe("450 g · více druhů");
  expect(evidenceOffers([row],day,offers)).toHaveLength(0);
  expect(toPin(row,day)?.id).toBe("page-note-"+row.leaflet_id+"-264");
  const page=filterAndPaginateAkceOffers(offers,DEFAULT_AKCE_FILTERS,day);
  expect(Object.values(buildAkceProductCards(page))[0]?.detailPath).toBe("/letaky/"+row.leaflet_id+"?strana=30&polozka=page-note-"+row.leaflet_id+"-264");
});
it("fails closed outside validity and without geometry",()=>{
  expect(toPin(row,"2026-12-25")).toBeNull();
  expect(toPin(row,"2026-12-15")).toBeNull();
  expect(toPin({...row,source_bbox:null},day)).toBeNull();
});
it("ranks groceries before toiletries, pet products and other goods",()=>{
  const base=evidenceOffers([row],day,[])[0]!;
  const groups=categoryGroups(["Granule pro psy s kuřecím masem","Šampon s ovocnou vůní","Borůvky","Sádlová vánočka"].map(extracted_name=>({...base,extracted_name,normalized_name:extracted_name})));
  expect(groups.map(g=>g.length)).toEqual([2,1,1]);
});
