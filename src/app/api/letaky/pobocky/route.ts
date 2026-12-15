import { loadActiveStoreBranches } from "@/lib/storeDirectory";
export async function GET(request:Request){
  const store=new URL(request.url).searchParams.get("store")??"";
  if(!/^[a-z0-9_-]{1,48}$/i.test(store))return Response.json([],{status:400});
  const rows=await loadActiveStoreBranches(store);
  return Response.json(rows,{headers:{"Cache-Control":"public, max-age=900"}});
}
