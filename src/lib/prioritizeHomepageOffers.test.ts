import { describe, expect, it } from "vitest";
import type { OfferRow } from "@/lib/offerDisplay";
import { prioritizeHomepageOffers } from "./prioritizeHomepageOffers";

function offer(
  id: string,
  name: string,
  store: string,
  comparableGroup = "mlecne|syry|kg",
): OfferRow {
  return {
    id,
    store_id: store,
    extracted_name: name,
    normalized_name: name.toLowerCase(),
    comparable_group_key: comparableGroup,
    price_total: 20,
    brand: null,
    category: "Test",
    unit_price_value: null,
    unit_price_unit: null,
    review_status: null,
    review_reason: null,
  };
}

describe("prioritizeHomepageOffers", () => {
  it("posune stejný pojmenovaný produkt ze tří obchodů před ostatní nabídky", () => {
    const unrelated = offer("1", "Mozzarella 125 g", "albert");
    const eidam = [
      offer("2", "Eidam 30 % plátky 100 g", "lidl"),
      offer("3", "Eidam 30 % plátky 100 g", "kaufland"),
      offer("4", "Eidam 30 % plátky 100 g", "penny"),
    ];

    expect(
      prioritizeHomepageOffers([unrelated, ...eidam]).map((item) => item.id),
    ).toEqual(["2", "3", "4", "1"]);
  });

  it("nezamění různé výrobky ze stejné skupiny za totožný produkt", () => {
    const input = [
      offer("1", "Mozzarella 125 g", "albert"),
      offer("2", "Gouda 100 g", "lidl"),
      offer("3", "Eidam 100 g", "penny"),
    ];

    expect(prioritizeHomepageOffers(input)).toEqual(input);
  });
});

it("řadí potraviny před drogerii i při srovnání nářadí ze tří obchodů", () => {
  const tools = ["a","b","c"].map(store=>({...offer(store,"Parkside akumulátor",store),category:"domacnost_zahrada"}));
  const soap = {...offer("d","Prací gel","a"),category:"Drogerie"};
  const food = {...offer("e","Vejce","a"),category:"Potraviny"};
  expect(prioritizeHomepageOffers([...tools,soap,food])).toEqual([food,soap,...tools]);
});

it("keeps ski gloves behind groceries even with a wrong source category",()=>{
  const gloves={...offer("1","ICEPEAK Lyžařské rukavice","lidl"),category:"Potraviny"};
  const food=offer("2","FAVORINA Mini štola","lidl");
  expect(prioritizeHomepageOffers([gloves,food])).toEqual([food,gloves]);
});
