import type {PageOffer} from "./leafletPins";

// One instance per open document. Never persist responses across accounts.
export function createOfferCache(now=Date.now){
  const pages=new Map<number,{expires:number;data:PageOffer[]}>();
  return {
    get(page:number){
      const entry=pages.get(page);
      if(entry&&entry.expires>now())return entry.data;
      pages.delete(page);
      return undefined;
    },
    put(page:number,data:PageOffer[]){
      pages.delete(page);
      if(!data.length)return;
      if(pages.size>=12)pages.delete(pages.keys().next().value!);
      pages.set(page,{expires:now()+60000,data});
    }
  };
}
