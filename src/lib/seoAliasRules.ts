export type AliasKind = "family" | "product";
export const MAX_ALIASES = 20;
export function isAliasKind(value: unknown): value is AliasKind {return value==="family"||value==="product";}
export function validAliasSlug(value: unknown): value is string {return typeof value==="string"&&value.length<=250&&/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value);}
export function aliasKey(value:string){return value.toLowerCase().replace(/[áčďéěíňóřšťúůýž]/g,c=>"acdeeinorstuuyz"["áčďéěíňóřšťúůýž".indexOf(c)]!).replace(/[^a-z0-9]+/g,"");}
export function normalizeAliases(value:unknown):string[]{
 if(!Array.isArray(value)||value.length>MAX_ALIASES)throw new Error("Zadej nejvýše 20 aliasů.");
 const found=new Map<string,string>();
 for(const raw of value){
  if(typeof raw!=="string"||Array.from(raw).some(c=>c.charCodeAt(0)<32||c.charCodeAt(0)===127||c==="<"||c===">"))throw new Error("Neplatný alias.");
  const alias=raw.trim().replace(/\s+/g," "),key=aliasKey(alias);
  if(alias.length<2||alias.length>120||key.length<2)throw new Error("Alias musí mít 2–120 znaků.");
  if(!found.has(key))found.set(key,alias);
 }
 return [...found.values()];
}
export function parseGeneratedAliases(result:unknown):string[]{
 if(!result||typeof result!=="object")throw new Error("AI nevrátila návrhy.");
 const response=(result as {response?:unknown}).response;
 const parsed:unknown=typeof response==="string"?JSON.parse(response.trim().replace(/^\x60\x60\x60(?:json)?\s*/i,"").replace(/\s*\x60\x60\x60$/,"")):response;
 if(!parsed||typeof parsed!=="object"||!("aliases" in parsed))throw new Error("AI nevrátila seznam aliasů.");
 return normalizeAliases(parsed.aliases);
}
