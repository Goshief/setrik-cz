import {it,expect} from "vitest";
import {geometryFromPdf,verifiedImageGeometry} from "./leafletPreview";
it("does not invent image geometry without a measured PDF viewport",()=>{
 const pdf=geometryFromPdf({width:600,height:900,convertToViewportRectangle:r=>r});
 expect(verifiedImageGeometry(pdf,800,900)).toBeNull();
 expect(verifiedImageGeometry(pdf,400,600)?.source).toBe("verified-image");
});
