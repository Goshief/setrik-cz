import fs from "node:fs";
import {describe,it,expect} from "vitest";
import {preparedLeafletCover} from "@/lib/leafletCoverAssets";
describe("prepared leaflet covers",()=>{
  it("uses valid small JPEGs for current documents missing ingestion thumbnails",()=>{
    for(const id of ["85192d4d-dde3-4148-9588-798059fa792a","285ddbbd-ce5e-4f3a-a5bf-6e96c34086cd","81a822e3-2c24-440e-afe4-50d2ec398aca","f373da35-b5fc-44b2-9a30-f24764b3b0ea","c8ac0852-0f1f-42f1-a561-38a702d533ae","eb18e766-e56a-464b-8228-663780b17ef5"]){
      const href=preparedLeafletCover(id)!;
      const bytes=fs.readFileSync(`public${href}`);
      expect([...bytes.subarray(0,2)]).toEqual([255,216]);
      expect(bytes.length).toBeLessThan(200_000);
    }
    expect(preparedLeafletCover("../file")).toBeNull();
    expect(preparedLeafletCover("aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa")).toBeNull();
  });
});
