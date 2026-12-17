import { expect, it } from "vitest";
import { pinStyle } from "./leafletPins";
import { forwardMargin, previewViewport } from "./leafletPreview";
import { reviewedPage } from "./reviewedLeafletPage";

it("requires a reviewed cover and a loaded matching image",()=>{
  expect(previewViewport(217/360,true)).not.toBeNull();
  expect(previewViewport(218/360,true)).toBeNull();
  expect(previewViewport(217/360,false)).toBeNull();
  expect(previewViewport(0.6,false)).toBeNull();
  for(const ratio of [0,NaN,1,0.7]) expect(previewViewport(ratio,true)).toBeNull();
});
it("places the eight reviewed links before PDF startup",()=>{
  const rows=reviewedPage("46173583-a52c-46b1-9c40-21315df2537a","2026-12-17");
  const viewport=previewViewport(600/1000,true)!;
  expect(rows).toHaveLength(8);
  for(const row of rows)expect(pinStyle(row.box,viewport)).not.toBeNull();
  expect(parseFloat(pinStyle(rows[0].box,viewport)!.top)).toBeCloseTo(20.46,2);
});
it("keeps the forward window shorter than one leaflet page",()=>{
  for(const width of [320,390,830,1440]){
    expect(forwardMargin(width)).toBeLessThan(width/0.6);
    expect(forwardMargin(width)).toBeLessThanOrEqual(360);
  }
});
