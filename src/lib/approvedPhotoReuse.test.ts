import { describe,it,expect } from "vitest";
import { validatedGtin,photoApprovalMetadata,selectApprovedPhoto,type ApprovedPhotoRow } from "./approvedPhotoReuse";
const ean="4006381333931";
const url=(key:string)=>"https://storage.example/storage/v1/object/public/product-types/"+key;
const metadata=photoApprovalMetadata({ean,reviewer:"admin-test",key:"exact-4006381333931.webp",license:"Supplier permission reference 123",sourceUrl:"https://manufacturer.example/product",rightsConfirmed:true,sourceKind:"manufacturer_permission"});
const row:ApprovedPhotoRow={image_url:url("exact-4006381333931.webp"),image_role:"exact",review_status:"approved",is_primary:true,is_active:true,metadata};
describe("approved exact photo reuse",()=>{
 it("validates GTIN without losing leading zeroes",()=>{expect(validatedGtin(ean)).toBe(ean);expect(validatedGtin("4006381333932")).toBeNull();expect(validatedGtin("00000000")).toBeNull();expect(validatedGtin(4006381333931)).toBeNull();});
 it("requires rights, own WebP and a non-generic product-specific image",()=>{
   expect(metadata).not.toBeNull();
   expect(photoApprovalMetadata({ean,reviewer:"admin",key:"banan.webp",license:"own",sourceUrl:"https://example.test",rightsConfirmed:true,sourceKind:"manufacturer_permission"})).toBeNull();
   expect(photoApprovalMetadata({ean,reviewer:"admin",key:"exact.webp",license:"",sourceUrl:"https://example.test",rightsConfirmed:false,sourceKind:"own"})).toBeNull();
 });
 it("reuses exactly one fully approved source, for the same GTIN only",()=>{
   expect(selectApprovedPhoto(ean,[row],url)).toEqual({key:"exact-4006381333931.webp",url:row.image_url});
   expect(selectApprovedPhoto("5901234123457",[row],url)).toBeNull();
   expect(selectApprovedPhoto(ean,[row,row],url)).toBeNull();
   expect(selectApprovedPhoto(ean,[{...row,review_status:"auto"}],url)).toBeNull();
   expect(selectApprovedPhoto(ean,[{...row,image_role:"representative"}],url)).toBeNull();
   expect(selectApprovedPhoto(ean,[{...row,image_url:"https://external.test/photo.webp"}],url)).toBeNull();
 });
});
