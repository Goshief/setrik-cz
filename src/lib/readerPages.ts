import { getSupabaseAdmin } from "./supabaseAdmin";

export type ReaderPage={src:string;width:number;height:number;bottom:number};
const cache=new Map<string,{expires:number;pages:ReaderPage[]}>();

export async function readerPages(id:string,end:string,expected:number|null):Promise<ReaderPage[]>{
  if(!/^[a-f0-9-]{36}$/.test(id)||!/^20\d\d-\d\d-\d\d$/.test(end))return [];
  const path="reader-webp-v1/"+end+"/"+id;
  const now=Date.now();
  // Expire before midnight in Prague, including DST changes.
  const day=new Intl.DateTimeFormat("en-CA",{timeZone:"Europe/Prague"});
  const ttl=Math.min(3600,Math.floor((Date.parse(end+"T23:00:00Z")-now)/1000));
  if(!(ttl>5)||day.format(now)>end)return [];
  const cached=cache.get(path);
  if(cached&&cached.expires>now&&(!expected||expected===cached.pages.length))return cached.pages;
  const load=async()=>{
    const bucket=getSupabaseAdmin().storage.from("leaflet-intake");
    const manifest=await bucket.download(path+"/ready.json");
    if(!manifest.data||manifest.data.size>8192)return [];
    const sizes:unknown=JSON.parse(await manifest.data.text()).sizes;
    if(!Array.isArray(sizes)||sizes.length<1||sizes.length>80||(expected&&sizes.length!==expected)||
       !sizes.every(s=>Array.isArray(s)&&s.length===2&&s.every(x=>Number.isFinite(x)&&x>0&&x<=1600)))return [];
    const paths=sizes.map((_,i)=>path+"/"+(i+1)+".webp");
    const duration=day.format(now+ttl*1000-1)>end?Math.min(ttl,Math.floor((Date.parse(end+"T22:00:00Z")-now)/1000)):ttl;
    if(duration<5)return [];
    const {data}=await bucket.createSignedUrls(paths,duration);
    if(!data||data.length!==sizes.length)return [];
    const pages:ReaderPage[]=[];
    for(const [i,p] of data.entries()){
      if(p.error||!p.signedUrl||p.path!==paths[i])return [];
      pages.push({src:p.signedUrl,width:sizes[i][0],height:sizes[i][1],
        bottom:id==="bf5b82c3-65a1-494d-a481-5dc0f830a3da"||id==="5d703c68-13ba-4282-a086-738830750efb"||id==="0785a44e-e087-4872-854b-ab5f55a770ff"?19.84252:0});
    }
    if(cache.size>=20)cache.clear();
    cache.set(path,{expires:now+Math.min(600,duration/2)*1000,pages});
    return pages;
  };
  let timer:ReturnType<typeof setTimeout>|undefined;
  try{
    return await Promise.race([load(),new Promise<ReaderPage[]>(resolve=>{timer=setTimeout(()=>resolve([]),2200);})]);
  }catch{return [];}finally{clearTimeout(timer);}
}
