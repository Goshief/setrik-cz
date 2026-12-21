import { computeOffersRawDerivedFields } from "./computeOffersRawDerivedFields";

const FIELDS=["normalized_name","normalized_name_canonical","brand_canonical","unit_base","unit_base_qty"] as const;
type Field=typeof FIELDS[number];
export type IdentityRecoveryRow=Record<string,unknown>&{id:string|number};
type RecoveryItem={id:string;name:string;store:string;source:string;proposed:Partial<Record<Field,string|number>>;familyCandidate:string|null;reasons:string[];conflicts:Field[]};
function nonempty(v:unknown){return v!=null&&String(v).trim()!=="";}
function same(a:unknown,b:unknown){return String(a).trim()===String(b).trim();}
function positive(v:unknown){return nonempty(v)&&Number.isFinite(Number(v))&&Number(v)>0;}
/** Read-only recovery proposal. No price, review status, family, exact identity or source fields are written. */
export function planIdentityRecovery(rows:readonly IdentityRecoveryRow[]){
  const items:RecoveryItem[]=[];const counts:Record<Field,number>={normalized_name:0,normalized_name_canonical:0,brand_canonical:0,unit_base:0,unit_base_qty:0};
  let excludedTest=0,withIdentityLink=0,withEan=0,conflictRows=0;const seen=new Set<string>();
  for(const row of rows){
    const id=String(row.id);
    if(seen.has(id))continue;
    seen.add(id);
    if([row.source_type,row.ingestion_source_type].some(v=>String(v??"").trim().toLowerCase()==="test")){excludedTest++;continue;}
    if(nonempty(row.store_product_id))withIdentityLink++;
    if(nonempty(row.ean))withEan++;
    const derived=computeOffersRawDerivedFields(row);
    const proposed:RecoveryItem["proposed"]={},conflicts:Field[]=[],reasons:string[]=[];
    const textFields=["normalized_name","normalized_name_canonical","brand_canonical"] as const;
    for(const f of textFields){
      const value=derived[f];
      if(!nonempty(value))continue;
      if(nonempty(row[f])&&!same(row[f],value)){conflicts.push(f);continue;}
      if(!nonempty(row[f])){
        // A contradictory existing normalized name blocks dependent canonical name.
        if(f==="normalized_name_canonical"&&conflicts.includes("normalized_name"))continue;
        proposed[f]=value!;
      }
    }
    const packValid=positive(row.pack_unit_qty)&&positive(derived.unit_base_qty)&&derived.unit_base!=null;
    if(packValid){
      const unitConflict=nonempty(row.unit_base)&&!same(row.unit_base,derived.unit_base);
      const qtyConflict=nonempty(row.unit_base_qty)&&Number(row.unit_base_qty)!==derived.unit_base_qty;
      if(unitConflict)conflicts.push("unit_base");
      if(qtyConflict)conflicts.push("unit_base_qty");
      if(!unitConflict&&!qtyConflict){
        if(!nonempty(row.unit_base))proposed.unit_base=derived.unit_base!;
        if(!nonempty(row.unit_base_qty))proposed.unit_base_qty=derived.unit_base_qty!;
      }
    }else reasons.push("missing_or_invalid_pack");
    if(!nonempty(row.brand))reasons.push("missing_brand");
    if(!nonempty(row.ean))reasons.push("missing_ean");
    if(!nonempty(row.store_product_id))reasons.push("missing_confirmed_product_link");
    if(!nonempty(row.extracted_name))reasons.push("missing_name");
    if(conflicts.length){conflictRows++;reasons.push("existing_value_conflict");for(const k of FIELDS)delete proposed[k];}
    for(const k of FIELDS)if(proposed[k]!=null)counts[k]++;
    items.push({id,name:String(row.extracted_name??""),store:String(row.store_id??""),source:String(row.ingestion_source_type??row.source_type??""),proposed,
      familyCandidate:conflicts.length||nonempty(row.product_family_key)?null:derived.product_family_key,reasons,conflicts});
  }
  return {scanned:seen.size,excludedTest,withIdentityLink,withEan,proposedRows:items.filter(i=>Object.keys(i.proposed).length>0).length,
    familyReviewRows:items.filter(i=>i.familyCandidate!=null).length,conflictRows,fields:counts,items};
}
