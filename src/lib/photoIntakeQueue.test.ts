import { describe, expect, it } from "vitest";
import { groupPhotoIntake, type PhotoIntakeRow } from "./photoIntakeQueue";
const row: PhotoIntakeRow = {
  id: "1", store: "lidl", name: "Banány", brand: null, variant: null,
  pack_qty: 1, pack_unit: "kg", pack_unit_qty: 1, pack_text: "1 kg",
  status: "unreviewed", page_no: 2, leaflet_id: "leaflet-a", valid_to: "2026-12-24",
  approved_image_key: null, has_approved_object: false,
};
describe("photo intake queue", () => {
  it("groups matching names across stores without approving illustrations", () => {
    const out = groupPhotoIntake([row, { ...row, id: "2", store: "albert", name: " banány " }],
      () => "banan.png");
    expect(out.items).toHaveLength(1);
    expect(out.items[0]).toMatchObject({ count: 2, linked: 0, suggested: 2, needsReview: 2,
      stores: ["albert", "lidl"], suggestions: ["banan.png"] });
  });
  it("preserves packaging and brand differences", () => {
    const out = groupPhotoIntake([row, { ...row, id: "2", pack_text: "500 g" },
      { ...row, id: "3", brand: "Different" }], () => null);
    expect(out.items).toHaveLength(3);
  });
  it("excludes unnamed, rejected and duplicate rows", () => {
    const out = groupPhotoIntake([row, row, { ...row, id: "2", name: " " },
      { ...row, id: "3", status: "rejected" }], () => null);
    expect(out).toMatchObject({ scanned: 3, unnamed: 1, excluded: 1 });
    expect(out.items[0]?.unmatched).toBe(1);
  });
  it("checks explicit object existence and keeps unresolved rows separately", () => {
    const out = groupPhotoIntake([
      { ...row, status: "approved", approved_image_key: "banan.png", has_approved_object: true },
      { ...row, id: "2", approved_image_key: "missing.png", has_approved_object: false },
    ], () => null);
    expect(out.items[0]).toMatchObject({ linked: 1, unmatched: 1, approved: 1, needsReview: 1 });
  });
});

it("links only unresolved, reviewed offer IDs to the editor", () => {
 const result = groupPhotoIntake([
   {...row,id:"a",status:"approved",approved_offer_id:"101",approved_image_key:"banan.webp",has_approved_object:true},
   {...row,id:"b",status:"approved",approved_offer_id:"102"},
   {...row,id:"c",status:"quarantine",approved_offer_id:"103"}
 ],()=>null);
 expect(result.items[0]?.offerIds).toEqual(["102"]);
});
