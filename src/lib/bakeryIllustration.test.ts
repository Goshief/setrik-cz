import { productKind } from "@/domain/offers/productKind";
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

it("separates the product from flavours and ingredients",()=>{
  for (const adjective of ["Máslová","Sádlová","Rumová","Ovocná","Zeleninová"]) {
    expect(bakeryIllustration(adjective+" vánočka s mandlemi")).toBe("/category-images/vanocka.webp");
  }
  expect(productKind("Máslové sušenky")?.categoryId).toBe("trvanlive");
  expect(productKind("Ovocný jogurt s příchutí vánočky")?.categoryId).toBe("mlecne_chlazene");
  expect(productKind("Jogurtová zmrzlina")?.categoryId).toBe("mrazene");
  expect(productKind("Forma na vánočku")).toBeNull();
  expect(productKind("Krmivo pro psy s jogurtem")).toBeNull();
});
