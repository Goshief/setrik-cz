import { resolveOfferPrice } from "@/domain/offers/priceModel";
import type { OfferRow } from "@/lib/offerDisplay";
import { formatOfferNameWithPackaging } from "@/lib/offerPackaging";
import { getOffersForShoppingEntry } from "@/lib/shoppingListResolveOffers";
import type { ShoppingListEntry } from "@/lib/shoppingListTypes";
import { formatStoreDisplayName } from "@/lib/storeDisplayName";

export type ShoppingPlanVariantId = "today" | "wait" | "split";
export type ShoppingPlanOptions = { maxStores?: 1 | 2 | 3; allowedStoreIds?: readonly string[] };

export type ShoppingPlanItem = { listKey:string; label:string; quantity:number; storeName:string; unitPriceKc:number; totalPriceKc:number; referenceTotalKc:number; validFrom:string|null; validTo:string|null };
export type ShoppingPlanVariant = { id:ShoppingPlanVariantId; title:string; available:boolean; complete:boolean; coveredItemCount:number; totalItemCount:number; totalKc:number|null; documentedSubtotalKc:number|null; savingsKc:number|null; storeNames:string[]; items:ShoppingPlanItem[]; unavailableReason:string|null };
export type ShoppingPlan = { itemCount:number; coveredItemCount:number; possibleSavingsKc:number|null; recommendedVariantId:ShoppingPlanVariantId|null; variants:ShoppingPlanVariant[] };

const round2=(value:number)=>Math.round(value*100)/100;

function filterOffers(offers:OfferRow[], options:ShoppingPlanOptions):OfferRow[]{
  if (!options.allowedStoreIds) return offers;
  const allowed=new Set(options.allowedStoreIds.map(String));
  return offers.filter(o=>allowed.has(String(o.store_id)));
}

function resolveItems(entries:ShoppingListEntry[], offers:OfferRow[], todayYmd:string, validity:"active"|"future", maxStores:1|2|3):ShoppingPlanItem[]{
  const items:ShoppingPlanItem[]=[]; const selectedStores=new Set<string>();
  for(const entry of entries){
    const priced=getOffersForShoppingEntry(entry,offers).map(offer=>({offer,price:resolveOfferPrice(offer,"shopping",todayYmd)})).filter(({price})=>price.isPubliclyUsable&&price.validityState===validity&&price.effectivePrice!=null).sort((a,b)=>(a.price.effectivePrice??Infinity)-(b.price.effectivePrice??Infinity));
    const selected=priced.find(({offer})=>{const store=String(offer.store_id); return selectedStores.has(store)||selectedStores.size<maxStores;});
    if(!selected||selected.price.effectivePrice==null) continue;
    selectedStores.add(String(selected.offer.store_id));
    const unitPriceKc=selected.price.effectivePrice; const referenceUnitKc=selected.price.referencePrice??unitPriceKc;
    items.push({listKey:entry.listKey,label:formatOfferNameWithPackaging(selected.offer)||entry.label,quantity:entry.quantity,storeName:formatStoreDisplayName(selected.offer.store_id),unitPriceKc,totalPriceKc:round2(unitPriceKc*entry.quantity),referenceTotalKc:round2(referenceUnitKc*entry.quantity),validFrom:typeof selected.offer.valid_from==="string"?selected.offer.valid_from.slice(0,10):null,validTo:typeof selected.offer.valid_to==="string"?selected.offer.valid_to.slice(0,10):null});
  }
  return items;
}

function buildVariant({id,title,entries,items,available,unavailableReason}:{id:ShoppingPlanVariantId;title:string;entries:ShoppingListEntry[];items:ShoppingPlanItem[];available:boolean;unavailableReason:string|null}):ShoppingPlanVariant{
  const documentedSubtotalKc=items.length?round2(items.reduce((s,i)=>s+i.totalPriceKc,0)):null; const complete=available&&entries.length>0&&items.length===entries.length;
  return {id,title,available,complete,coveredItemCount:items.length,totalItemCount:entries.length,totalKc:complete?documentedSubtotalKc:null,documentedSubtotalKc,savingsKc:null,storeNames:[...new Set(items.map(i=>i.storeName))],items,unavailableReason};
}
const ORDER:ShoppingPlanVariantId[]=["today","wait","split"];

export function computeShoppingPlan(entries:ShoppingListEntry[], offers:OfferRow[], todayYmd=new Date().toISOString().slice(0,10), options:ShoppingPlanOptions={}):ShoppingPlan{
  const maxStores=options.maxStores??3; const eligibleOffers=filterOffers(offers,options);
  const activeItems=resolveItems(entries,eligibleOffers,todayYmd,"active",maxStores); const futureItems=resolveItems(entries,eligibleOffers,todayYmd,"future",maxStores); const activeStores=[...new Set(activeItems.map(i=>i.storeName))];
  const today=buildVariant({id:"today",title:"Nakoupit dnes",entries,items:activeItems,available:activeItems.length>0,unavailableReason:entries.length===0?"Nejdřív přidej položky do nákupního seznamu.":activeItems.length===0?"Pro položky nemáme aktivní nabídky s doloženou cenou.":null});
  const wait=buildVariant({id:"wait",title:"Počkat",entries,items:futureItems,available:futureItems.length>0,unavailableReason:entries.length===0?"Nejdřív přidej položky do nákupního seznamu.":futureItems.length===0?"Nemáme spolehlivá budoucí data pro tyto položky.":null});
  const canSplit=entries.length>0&&activeItems.length===entries.length&&activeStores.length>=2&&activeStores.length<=maxStores;
  const split=buildVariant({id:"split",title:"Rozdělit nákup",entries,items:canSplit?activeItems:[],available:canSplit,unavailableReason:entries.length===0?"Nejdřív přidej položky do nákupního seznamu.":activeItems.length!==entries.length?"Rozdělení nelze spočítat, protože nejsou naceněné všechny položky.":activeStores.length<2?"Doložené položky jsou pouze v jednom obchodě.":activeStores.length>maxStores?`Nákup překračuje limit ${maxStores} obchodů.`:null});
  const raw=[today,wait,split]; const complete=raw.filter(v=>v.complete&&v.totalKc!=null&&Number.isFinite(v.totalKc)); const totals=[...new Set(complete.map(v=>v.totalKc as number))]; const comparable=totals.length>=2; const high=comparable?Math.max(...totals):null;
  const variants=raw.map(v=>({...v,savingsKc:high!=null&&v.totalKc!=null?Math.max(0,round2(high-v.totalKc)):null}));
  const ranked=variants.filter(v=>v.complete&&v.totalKc!=null).sort((a,b)=>{const p=(a.totalKc??0)-(b.totalKc??0);if(Math.abs(p)>.009)return p;const s=a.storeNames.length-b.storeNames.length;if(s)return s;return ORDER.indexOf(a.id)-ORDER.indexOf(b.id)});
  return {itemCount:entries.length,coveredItemCount:Math.max(0,...variants.map(v=>v.coveredItemCount)),possibleSavingsKc:comparable?round2(Math.max(...totals)-Math.min(...totals)):null,recommendedVariantId:comparable?(ranked[0]?.id??null):null,variants};
}
