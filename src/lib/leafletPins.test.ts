import { describe, it } from "vitest";
import assert from "node:assert/strict";
import { productPinStyles, rankedPrices, cardRequired, linkedPage, leafletLink, recipeFor, matchKey, pdfBox, pinStyle } from "./leafletPins";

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
it("marks loyalty even when the imported total already equals the card price",()=>{
  assert.equal(cardRequired(19.9,false,"19.90",true),true);
  assert.equal(cardRequired(19.9,false,20,true),false);
  assert.equal(cardRequired(19.9,false,null,false),false);
});
it("shares an offer on its actual page and rejects invalid pages",()=>{
  const link=new URL(leafletLink("https://setrik.cz/letaky/x?strana=1",4,"234"));
  assert.equal(link.searchParams.get("polozka"),"234");
  assert.equal(linkedPage(link.search,60),4);
  assert.equal(linkedPage("?strana=999",60),1);
  assert.equal(linkedPage("?strana=1.5",60),1);
});
it("shows only supported recipe suggestions",()=>{
  assert.ok(recipeFor("Olma Smetana ke šlehání 33 %"));
  assert.equal(recipeFor("Čisticí prostředek"),null);
});

it("compares equivalent packs without merging multipacks",()=>{
  const milk={brand:"A",extracted_name:"Milk",pack_unit:"l",pack_unit_qty:0.5};
  assert.equal(matchKey(milk),matchKey({...milk,pack_unit:"ml",pack_unit_qty:500}));
  assert.notEqual(matchKey(milk),matchKey({...milk,pack_unit:"ml",pack_unit_qty:250,multipack_count:2}));
  assert.notEqual(matchKey(milk),matchKey({...milk,pack_unit:"kg"}));
});
it("prefers unrestricted offers at the same price and skips invalid prices",()=>{
  const a={store:"A",price:30,card:false,until:""};
  assert.deepEqual(rankedPrices({...a,id:"a",storeId:"1",name:"Milk",pack:"",box:null,others:[
    {...a,price:0},{...a,price:20,card:true,store:"B"},{...a,price:20,store:"C"}
  ]}).map(p=>p.store),["C","B","A"]);
});

it("splits adjacent price targets even when their vertical coordinates almost match",()=>{
  for(const width of [320,375,390,768,1440]){
    const view={width,height:width*1.5,convertToViewportRectangle:([x,y,r,b]:number[])=>[x*width/100,y*width*.015,r*width/100,b*width*.015]};
    const rows=[{box:[50,42,68,50],pricePoint:[59,48.57]},{box:[61,44,73,58],pricePoint:[69,48.65]}];
    for(const items of [rows,[...rows].reverse()]){
      const styles=productPinStyles(items,view);
      for(const [i,{pricePoint:[x,y]}] of items.entries()){
        assert.deepEqual(styles.map(s=>!!s&&parseFloat(s.left)<x&&parseFloat(s.left)+parseFloat(s.width)>x&&
          parseFloat(s.top)<y&&parseFloat(s.top)+parseFloat(s.height)>y),[i===0,i===1]);
      }
    }
  }
});
it("separates existing overlapping PDF regions without price metadata",()=>{
  const [a,b]=productPinStyles([{box:[0,0,55,50]},{box:[45,0,100,50]}],
    {width:100,height:100,convertToViewportRectangle:r=>r});
  assert.ok(a&&b&&parseFloat(a.left)+parseFloat(a.width)<=parseFloat(b.left));
});

it("keeps a sparse Penny product inside its actual PDF evidence, not neighbouring products",()=>{
 const view={width:600,height:850,convertToViewportRectangle:([x,y,r,b]:number[])=>[x,850-y,r,850-b]};
 const box=pdfBox({x:200.239,y:434.948,width:67.259832,height:26.3672});
 const expected=pinStyle(box,view)!;
 const [penny]=productPinStyles([{box,storeId:"penny"}],view);
 for(const key of ["left","top","width","height"] as const)assert.ok(Math.abs(parseFloat(penny![key])-parseFloat(expected[key]))<1e-8);
 const [lidl]=productPinStyles([{box,storeId:"lidl"}],view);
 assert.ok(parseFloat(lidl!.width)>parseFloat(penny!.width));
 assert.ok(parseFloat(lidl!.height)>parseFloat(penny!.height));
});
