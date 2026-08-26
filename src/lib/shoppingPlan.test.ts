import { describe, expect, it } from "vitest";
import type { OfferRow } from "@/lib/offerDisplay";
import type { ShoppingListEntry } from "@/lib/shoppingListTypes";
import { computeShoppingPlan } from "@/lib/shoppingPlan";
const TODAY="2026-07-29";
function entry(offerId:string,label:string,quantity=1):ShoppingListEntry{return{listKey:`p:${offerId}`,type:"product",label,offerId,quantity};}
function offer(id:string,storeId:string,price:number,overrides:Partial<OfferRow>={}):OfferRow{return{id,store_id:storeId,extracted_name:`Položka ${id}`,normalized_name:`polozka ${id}`,price_total:price,price_standard:price+10,brand:null,category:"Test",unit_price_value:null,unit_price_unit:null,valid_from:"2026-07-01",valid_to:"2026-07-31",review_status:"published",review_reason:null,...overrides};}
describe("computeShoppingPlan",()=>{
 it("spočítá úplnou dnešní variantu",()=>{const p=computeShoppingPlan([entry("1","Mléko",2),entry("2","Chléb")],[offer("1","lidl",30),offer("2","albert",40)],TODAY);expect(p.variants.find(v=>v.id==="today")).toMatchObject({complete:true,totalKc:100});});
 it("nevytvoří celkovou cenu z neúplného košíku",()=>{const p=computeShoppingPlan([entry("1","Mléko"),entry("missing","Chléb")],[offer("1","lidl",30)],TODAY);expect(p.variants.find(v=>v.id==="today")).toMatchObject({complete:false,totalKc:null,documentedSubtotalKc:30});});
 it("zpřístupní budoucí data jen variantě Počkat",()=>{const p=computeShoppingPlan([entry("3","Jogurt")],[offer("3","kaufland",22,{valid_from:"2026-08-02",valid_to:"2026-08-08"})],TODAY);expect(p.variants.find(v=>v.id==="wait")).toMatchObject({available:true,complete:true,totalKc:22});});
 it("respektuje maxStores=1 a nepřidá druhý obchod",()=>{const p=computeShoppingPlan([entry("1","Mléko"),entry("2","Chléb")],[offer("1","lidl",30),offer("2","albert",40)],TODAY,{maxStores:1});const today=p.variants.find(v=>v.id==="today");expect(today?.storeNames).toHaveLength(1);expect(today?.complete).toBe(false);expect(p.variants.find(v=>v.id==="split")?.available).toBe(false);});
 it("použije levnější nabídku v již vybraném obchodě místo překročení maxStores",()=>{const p=computeShoppingPlan([entry("1","Mléko"),entry("2","Chléb")],[offer("1","lidl",30),offer("2","albert",20),offer("2","lidl",25)],TODAY,{maxStores:1});const today=p.variants.find(v=>v.id==="today");expect(today).toMatchObject({complete:true,storeNames:["Lidl"],totalKc:55});});
 it("odfiltruje obchody mimo povolený geografický výběr",()=>{const p=computeShoppingPlan([entry("1","Mléko")],[offer("1","lidl",20),offer("1","albert",10)],TODAY,{allowedStoreIds:["lidl"]});expect(p.variants.find(v=>v.id==="today")?.items[0]).toMatchObject({storeName:"Lidl",unitPriceKc:20});});
});
