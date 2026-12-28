import {getSupabaseAdmin} from "@/lib/supabaseAdmin";
import {MAX_ALIASES,type AliasKind} from "@/lib/seoAliasRules";
export async function loadPublicSeoAliases(kind:AliasKind,slug:string):Promise<string[]>{
 try{const{data,error}=await getSupabaseAdmin().from("public_seo_aliases").select("alias").eq("target_kind",kind).eq("target_slug",slug).order("created_at").limit(MAX_ALIASES);return error?[]:(data??[]).flatMap(a=>typeof a.alias==="string"?[a.alias]:[]);}catch{return [];}
}
