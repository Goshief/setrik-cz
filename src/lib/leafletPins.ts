export type PagePrice = { href?:string; note?:string; standard?:number; storeId?:string; store: string; price: number; card: boolean; until: string };
export type PageOffer = PagePrice & {
  pricePoint?: number[]; id: string; reviewStatus?:"quarantine"; hint?:boolean; similar?:boolean; photo?:string; page?:number; storeId:string; name: string; pack: string; box: number[] | null; others: PagePrice[];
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

/** Keep the approved Kaufland cover-page price target compact.
 * The imported candidate bbox covers a product tile, not just its price.
 * Anchor toward the right-hand price label; do not alter Lidl targets. */
export function compactKauflandCoverPin(style: ReturnType<typeof pinStyle>) {
  if (!style) return null;
  const left = parseFloat(style.left), top = parseFloat(style.top);
  const width = parseFloat(style.width), height = parseFloat(style.height);
  if (![left, top, width, height].every(Number.isFinite) || width <= 0 || height <= 0) return style;
  const targetWidth = Math.min(width, 10);
  const targetHeight = Math.min(height, 5);
  const x = Math.min(100 - targetWidth, left + width * 0.75 - targetWidth / 2);
  const y = Math.min(100 - targetHeight, top + height / 2 - targetHeight / 2);
  return { left: Math.max(0, x) + "%", top: Math.max(0, y) + "%",
    width: targetWidth + "%", height: targetHeight + "%" };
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
/** Candidate expansion only; productPinStyles resolves collisions before use. */
export function expandTarget(box:[number,number,number,number]):[number,number,number,number] {
  const [l,t,r,b]=box,w=r-l,h=b-t;
  if(![l,t,r,b].every(Number.isFinite)||w<=0||h<=0)return box;
  const dx=Math.min(9,Math.max(0,(32-w)/2)),dy=Math.min(8,Math.max(0,(21-h)/2));
  return [Math.max(0,l-dx),Math.max(0,t-dy),Math.min(100,r+dx),Math.min(100,b+dy)];
}
export function productPinStyles(items: (Pick<PageOffer,"box"|"pricePoint"> & Partial<Pick<PageOffer,"storeId">>)[], view: PageViewport) {
  const regions=items.map(({box})=>{
    const style=pinStyle(box,view);
    if(!style)return null;
    const x=parseFloat(style.left), y=parseFloat(style.top);
    const w=parseFloat(style.width), h=parseFloat(style.height);
    const original:[number,number,number,number]=[x,y,x+w,y+h];
    // Apply the same candidate expansion to all retailers; resolve collisions below.
    // Outline the actual product region; do not inflate it into neighbouring offers.
    const expanded=expandTarget(original);
    return {original,expanded};
  });
  const styles=regions.map(region=>{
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
  // Divide overlapping targets while retaining both anchors. Work in the
  // rendered coordinate space so the same split survives resizing.
  const rects=styles.map((s,i)=>{
    const region=regions[i];
    if(!s||!region)return null;
    const x=parseFloat(s.left),y=parseFloat(s.top);
    const [l,t,r,b]=region.original;
    const point=items[i].pricePoint;
    const anchor=point&&point[0]>=l&&point[0]<=r&&point[1]>=t&&point[1]<=b
      ?point:[(l+r)/2,(t+b)/2];
    return {anchor,edges:[x,y,x+parseFloat(s.width),y+parseFloat(s.height)]};
  });
  for(const [i,a] of rects.entries()){
    if(!a)continue;
    for(let j=0;j<i;j++){
      const b=rects[j];
      if(!b)continue;
      const A=a.edges,B=b.edges;
      if([0,1].some(t=>Math.min(A[t+2],B[t+2])-Math.max(A[t],B[t])<1e-7))continue;
      let best=Infinity,axis=-1,cut=0;
      for(const t of [0,1]){
        const delta=a.anchor[t]-b.anchor[t];
        if(Math.abs(delta)<1e-7)continue;
        const [left,right]=delta<0?[A,B]:[B,A];
        const mid=(a.anchor[t]+b.anchor[t])/2;
        const border=Math.max(Math.min(a.anchor[t],b.anchor[t])+Math.min(.6,Math.abs(delta)/2),
          Math.min(Math.max(a.anchor[t],b.anchor[t])-Math.min(.6,Math.abs(delta)/2),
            Math.max(right[t],Math.min(left[t+2],mid))));
        const loss=Math.max(0,left[t+2]-border)/(left[t+2]-left[t])
          +Math.max(0,border-right[t])/(right[t+2]-right[t])+(Math.abs(delta)<1.2?3:0);
        if(loss<best){best=loss;axis=t;cut=border;}
      }
      if(axis<0)continue; // Coincident anchors cannot be separated reliably.
      const [left,right]=a.anchor[axis]<b.anchor[axis]?[A,B]:[B,A];
      left[axis+2]=Math.min(left[axis+2],cut);
      right[axis]=Math.max(right[axis],cut);
      for(const k of [i,j]){
        const [l,t,r,d]=rects[k]!.edges;
        styles[k]={left:l+"%",top:t+"%",width:(r-l)+"%",height:(d-t)+"%"};
      }
    }
  }
  return styles;
}

/** Moderation supersedes a matching product, not every product on its page. */
export type ModeratedPosition = {page:number; name:string; box:number[]|null};
export function matchesModeratedPin(pin:Pick<PageOffer,"page"|"name"|"box">, positions:ModeratedPosition[]) {
  const clean=(s:string)=>s.normalize("NFC").toLowerCase().replace(/\s+/g," ").trim();
  return positions.some(pos=>{
    if((pin.page??1)!==pos.page)return false;
    const sameName=!!clean(pos.name)&&clean(pos.name)===clean(pin.name);
    const a=pin.box,b=pos.box;
    if(!a||!b)return sameName;
    const areaA=(a[2]-a[0])*(a[3]-a[1]),areaB=(b[2]-b[0])*(b[3]-b[1]);
    if(!(areaA>0&&areaB>0))return false;
    const overlap=Math.max(0,Math.min(a[2],b[2])-Math.max(a[0],b[0]))*
      Math.max(0,Math.min(a[3],b[3])-Math.max(a[1],b[1]));
    return (sameName&&overlap/Math.min(areaA,areaB)>=0.25) ||
      (overlap/Math.min(areaA,areaB)>=0.9&&overlap/Math.max(areaA,areaB)>=0.6);
  });
}
