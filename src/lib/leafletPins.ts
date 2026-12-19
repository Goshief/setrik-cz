export type PagePrice = { href?:string; note?:string; standard?:number; storeId?:string; store: string; price: number; card: boolean; until: string };
export type PageOffer = PagePrice & {
  id: string; hint?:boolean; similar?:boolean; photo?:string; page?:number; storeId:string; name: string; pack: string; box: number[] | null; others: PagePrice[];
};
export type PageViewport = {
  width: number; height: number;
  convertToViewportRectangle: (rect: number[]) => number[];
};

export function pdfBox(raw: unknown) {
  if (!raw || typeof raw !== "object") return null;
  const { x, y, width, height } = raw as Record<string, number>;
  if (![x,y,width,height].every(Number.isFinite) || width <= 0 || height <= 0) return null;
  return [x,y,x+width,y+height];
}

export function pinStyle(box: number[] | null, view: PageViewport) {
  if (!box || box.length !== 4 || !(view.width>0 && view.height>0)) return null;
  const [a,b,c,d] = view.convertToViewportRectangle(box);
  const x = Math.max(0,Math.min(a,c)), y = Math.max(0,Math.min(b,d));
  const w = Math.min(view.width,Math.max(a,c))-x;
  const h = Math.min(view.height,Math.max(b,d))-y;
  if (!(w>0 && h>0) || w*h > view.width*view.height*0.8) return null;
  return { left: x/view.width*100+"%", top: y/view.height*100+"%",
    width: w/view.width*100+"%", height: h/view.height*100+"%" };
}

type Identity = {
  extracted_name?: string|null;
  comparable_group_key?: string|null; normalized_name?: string|null; brand?: string|null;
  pack_unit_qty?: unknown; pack_unit?: string|null; pack_qty?: unknown; multipack_count?: unknown;
};
export function packKey(row: Identity) {
  const size=Number(row.pack_unit_qty), count=Number(row.multipack_count ?? row.pack_qty ?? 1);
  if (!Number.isFinite(size) || size<=0 || !Number.isSafeInteger(count) || count<=0 || !row.pack_unit?.trim()) return "";
  return (count>1 ? count+" × " : "")+String(size).replace(".",",")+" "+row.pack_unit.trim().toLowerCase();
}
export function rankedPrices(item: PageOffer) {
  return [item,...item.others].filter(p=>Number.isFinite(p.price)&&p.price>0)
    .sort((a,b)=>a.price-b.price || Number(a.card)-Number(b.card));
}
export function matchKey(row: Identity) {
  const unit=row.pack_unit?.trim().toLowerCase();
  if (unit==="kg" || unit==="l") {
    const quantity=Number(row.pack_unit_qty)*1000;
    if(Number.isSafeInteger(quantity)) row={...row,pack_unit:unit==="kg"?"g":"ml",pack_unit_qty:quantity};
  }
  const parts=row.comparable_group_key?.trim() && row.normalized_name?.trim()
    ? ["group",row.comparable_group_key,row.normalized_name,row.brand,packKey(row)]
    : ["exact",row.extracted_name,row.brand,packKey(row)];
  return parts.every(value=>value?.trim()) ? JSON.stringify(parts.map(value=>value?.trim().normalize("NFC").toLowerCase())) : null;
}

export function cardRequired(price:number, required:boolean, cardPrice:unknown, flag:unknown) {
  return required || ((flag===true || flag===1 || flag==="true") &&
    price>0 && Number(cardPrice)===price);
}
export function leafletLink(href:string,page:number,item:string) {
  const url=new URL(href);
  url.searchParams.set("strana",String(page));
  url.searchParams.set("polozka",item);
  return url.href;
}
export function linkedPage(search:string,total:number) {
  const page=Number(new URLSearchParams(search).get("strana"));
  return Number.isInteger(page) && page>=1 && page<=total ? page : 1;
}
export function recipeFor(name:string) {
  const n=name.toLowerCase();
  if (/smetana ke šlehání|šlehačka/.test(n)) return ["Čokoládová pěna","Rozpusť 100 g hořké čokolády a nech ji zchladnout. Ušlehej 200 g studené smetany, po částech ji vmíchej do čokolády a rozděl do dvou sklenic. Nech dvě hodiny v lednici."];
  if (/mandarinky|pomelo/.test(n) && !/šťáva|nápoj|sirup/.test(n)) return ["Citrusový salát","Oloupej ovoce a rozděl ho na kousky. Přidej nakrájené jablko, dvě lžíce bílého jogurtu a hrst vlašských ořechů."];
  if (/brambory/.test(n)) return ["Pečené brambory","Nakrájej 500 g brambor na měsíčky. Promíchej se lžící oleje, česnekem a rozmarýnem. Peč při 200 °C asi 35 minut doměkka."];
  return null;
}

/** Expand small price targets into free space in viewport percentages.
 * Split gaps between neighbours, preserving the original clickable areas. */
export function productPinStyles(items: Pick<PageOffer,"box">[], view: PageViewport) {
  const regions=items.map(({box})=>{
    const style=pinStyle(box,view);
    if(!style)return null;
    const x=parseFloat(style.left), y=parseFloat(style.top);
    const w=parseFloat(style.width), h=parseFloat(style.height);
    const original=[x,y,x+w,y+h];
    const dx=Math.min(9,Math.max(0,(32-w)/2));
    const dy=Math.min(8,Math.max(0,(21-h)/2));
    const expanded=[Math.max(0,x-dx),Math.max(0,y-dy),Math.min(100,x+w+dx),Math.min(100,y+h+dy)];
    return {original,expanded};
  });
  return regions.map(region=>{
    if(!region)return null;
    const {original:a,expanded:e}=region;
    const result=e.slice();
    for(const other of regions){
      if(!other||other===region)continue;
      const {original:b,expanded:f}=other;
      if(e[2]<=f[0]||f[2]<=e[0]||e[3]<=f[1]||f[3]<=e[1])continue;
      const gaps=[a[0]-b[2],a[1]-b[3],b[0]-a[2],b[1]-a[3]];
      const gap=Math.max(...gaps);
      if(gap<0){Object.assign(result,a);break;}
      for(let i=0;i<4;i++){
        if(gaps[i]!==gap)continue;
        result[i]=i<2?Math.max(result[i],a[i]-gap/2):Math.min(result[i],a[i]+gap/2);
      }
    }
    const [left,top,right,bottom]=result;
    return {left:left+"%",top:top+"%",width:(right-left)+"%",height:(bottom-top)+"%"};
  });
}
