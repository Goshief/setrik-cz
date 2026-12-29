import {it,expect} from "vitest";
import {resolvePageCount,resolveReaderMode,offerResponseState} from "./leafletReaderMode";
it("uses first valid count for every retailer",()=>{
 expect(resolvePageCount(0,undefined,44)).toBe(44);
 expect(resolvePageCount(8,44,55)).toBe(8);
 expect(resolvePageCount(0,251,-2)).toBeNull();
 expect(resolvePageCount(0,1.5,23)).toBe(23);
});
it("uses local document even without known count",()=>{
 expect(resolveReaderMode({embedded:true,hasDocument:true,pageCount:null})).toBe("scroll");
 expect(resolveReaderMode({embedded:false,hasDocument:true,pageCount:50})).toBe("paged");
 expect(resolveReaderMode({embedded:true,hasDocument:false,pageCount:50})).toBe("paged");
});
it("distinguishes empty offers from failed requests",()=>{
 expect(offerResponseState(200,[])).toBe("empty");
 expect(offerResponseState(200,[{id:"x"}])).toBe("offers");
 expect(offerResponseState(403,[])).toBe("error");
 expect(offerResponseState(503,{error:"unavailable"})).toBe("error");
});
