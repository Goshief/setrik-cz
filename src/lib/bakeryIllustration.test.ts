import {it,expect} from "vitest";
import {bakeryIllustration} from "./offerCategoryIllustration";

it("matches bakery illustrations even when the offer detail includes a pack",()=>{
  for(const [name,key] of [
    ["Mini štola 100 g","stola"],["FAVORINA Mini štola · máslová nebo marcipánová 200 g","stola"],
    ["Koblihy s ovocnou náplní s jahodovou příchutí","kobliha"],
    ["OREO Donut s náplní 73 g","donut"],["FAVORINA Kulaté perníčky glazované · mléčná nebo hořká čokoláda 200 g","pernicky"]
  ]) expect(bakeryIllustration(name)).toBe("/category-images/"+key+".webp");
  expect(bakeryIllustration("Mléčná čokoláda")).toBeNull();
});
