import {describe,it,expect} from "vitest";
import {matchesModeratedPin} from "./leafletPins";
describe("partly moderated leaflet pages",()=>{
  const pos={page:1,name:"Mléko",box:[0,0,20,20]};
  it("replaces only the matching position",()=>{
    expect(matchesModeratedPin({page:1,name:"Mléko",box:[1,1,19,19]},[pos])).toBe(true);
    expect(matchesModeratedPin({page:1,name:"Máslo",box:[25,0,45,20]},[pos])).toBe(false);
    expect(matchesModeratedPin({page:1,name:"Mléko",box:[25,0,45,20]},[pos])).toBe(false);
  });
  it("matches geometry when the corrected name changes, never across pages",()=>{
    expect(matchesModeratedPin({page:1,name:"Plnotučné mléko",box:[1,1,19,19]},[pos])).toBe(true);
    expect(matchesModeratedPin({page:2,name:"Mléko",box:[0,0,20,20]},[pos])).toBe(false);
  });
  it("does not suppress a neighbouring target with a small overlap",()=>{
    expect(matchesModeratedPin({page:1,name:"Máslo",box:[18,0,38,20]},[pos])).toBe(false);
  });
});
