import { describe, it } from "vitest";
import assert from "node:assert/strict";
import { matchKey, pdfBox, pinStyle } from "./leafletPins";

describe("leaflet pins",()=>{
  const box=pdfBox({x:10,y:40,width:20,height:30});
  it("uses the PDF viewport to flip the vertical axis",()=>{
    assert.deepEqual(pinStyle(box,{width:200,height:200,
      convertToViewportRectangle:([x,y,r,b])=>[2*x,200-2*y,2*r,200-2*b]}),
      {left:"10%",top:"30%",width:"20%",height:"30%"});
  });
  it("handles rotated pages and clips overflow",()=>{
    assert.deepEqual(pinStyle(box,{width:100,height:20,
      convertToViewportRectangle:([x,y,r,b])=>[y,x,b,r]}),
      {left:"40%",top:"50%",width:"30%",height:"50%"});
  });
  it("ignores invalid and oversized regions",()=>{
    assert.equal(pdfBox({x:0,y:0,width:-2,height:20}),null);
    assert.equal(pinStyle([0,0,100,100],{width:100,height:100,convertToViewportRectangle:r=>r}),null);
  });
  it("requires matching name, brand, comparison group and packaging",()=>{
    const a={brand:"Olma",normalized_name:"smetana 33",comparable_group_key:"cream",pack_unit:"g",pack_unit_qty:200};
    assert.ok(matchKey(a));
    const direct={...a,normalized_name:null,comparable_group_key:null,extracted_name:"Olma 33 %"};
    assert.ok(matchKey(direct));
    assert.notEqual(matchKey(direct),matchKey({...direct,extracted_name:"Olma 12 %"}));
    assert.equal(matchKey({...a,brand:null}),null);
    for(const delta of [{pack_unit_qty:250},{normalized_name:"smetana 12"},{multipack_count:2},{brand:"Other"}])
      assert.notEqual(matchKey(a),matchKey({...a,...delta}));
  });
});
