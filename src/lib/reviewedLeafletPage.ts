import type { PageOffer } from "./leafletPins";

// Reviewed cover of the 17–20 Dec issue. Top-left PDF points, not canvas pixels.
// These document links are not catalog IDs and never enter price matching.
const cover: [string, string, string, number, number[], number?, boolean?, string?][] = [
  ["pistacie", "ALESTO Pistácie", "250 g", 69.90, [9,205,208,420], 119.90, true],
  ["brambory", "Brambory salátové – varný typ A", "5 kg", 49.90, [212,103,400,420], 99.90],
  ["hrozny", "Bílé hrozny stolní bezsemenné", "500 g", 44.90, [402,103,592,420], 69.90],
  ["kofola", "Kofola", "4 × 2,25 l", 89.90, [9,422,208,702]],
  ["losos", "Losos obecný", "100 g · max. 5 balení na nákup", 28.90, [212,422,592,702], undefined, false, "2026-12-24"],
  ["mleko", "PILOS Trvanlivé mléko plnotučné", "1 l · max. 24 ks na nákup", 11.90, [9,704,208,945]],
  ["vejce", "Podestýlková vejce M", "20 ks · max. 3 balení na nákup", 44.90, [212,704,400,945]],
  ["kureci", "Kuřecí prsní řízky", "1 kg · max. 5 balení na nákup", 99.90, [402,704,592,945], undefined, false, "2026-12-24"],
];

export function reviewedPage(id: string, today: string): PageOffer[] {
  if (id !== "46173583-a52c-46b1-9c40-21315df2537a" ||
      today < "2026-12-17" || today > "2026-12-20") return [];
  return cover.map(([key,name,pack,price,[left,top,right,bottom],standard,card=false,until="2026-12-20"]) => ({
    id: "page-note-"+id+"-"+key, name, pack, price, standard, card, until,
    storeId:"lidl", store:"Lidl", page:1, others:[],
    box:[left,1001.82-bottom,right,1001.82-top],
  }));
}
