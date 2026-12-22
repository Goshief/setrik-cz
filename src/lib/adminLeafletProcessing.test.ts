import {describe,it,expect} from "vitest";
import {summarizeProcessing,type ProcessingDocument} from "./adminLeafletProcessing";
const base:ProcessingDocument={id:"a",retailerId:"kaufland",title:"A",validFrom:"2026-12-20",validTo:"2026-12-24",pageCount:20,processedPages:18,candidates:100,approved:5,unreviewed:50,quarantine:35,rejected:10,status:"failed",hasError:true};
describe("unified leaflet admin",()=>{
  it("counts all active editions and excludes expired and future documents",()=>{
    const r=summarizeProcessing([base,{...base,id:"b",candidates:25},{...base,id:"c",validTo:"2026-12-21"},{...base,id:"d",validFrom:"2026-12-25"}],"2026-12-22");
    expect(r.totals).toMatchObject({documents:2,candidates:125,approved:10,missingPages:4,waiting:170,attention:2});
    expect(r.retailers[0][1].documents).toBe(2);
  });
  it("does not mistake unknown pages for complete or zero-page coverage",()=>{
    const r=summarizeProcessing([{...base,retailerId:"globus",pageCount:null,processedPages:0,candidates:0,approved:0,quarantine:0,rejected:0,unreviewed:0}],"2026-12-22");
    expect(r.totals).toMatchObject({documents:1,knownPages:0,unknownDocuments:1,attention:1});
  });
});
