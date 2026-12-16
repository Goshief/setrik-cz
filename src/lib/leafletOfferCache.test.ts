import {it} from "vitest";
import assert from "node:assert/strict";
import {createOfferCache} from "./leafletOfferCache";
it("limits offer retention per reader, expires stale pages and never caches empty results",()=>{
  let t=0;
  const cache=createOfferCache(()=>t);
  const items=[{id:"1",storeId:"a",store:"A",price:10,name:"test",box:null,others:[],card:false,until:"",pack:""}];
  for(let page=1;page<=13;page++)cache.put(page,items);
  assert.equal(cache.get(1),undefined);
  assert.equal(cache.get(2),items);
  assert.equal(createOfferCache().get(2),undefined);
  cache.put(2,[]);
  assert.equal(cache.get(2),undefined);
  t=60000;
  assert.equal(cache.get(13),undefined);
});
