/** Resolve page counts without retailer-specific fallbacks. */
export function resolvePageCount(imageCount:number,editionCount:number|null|undefined,catalogCount:number|null|undefined):number|null {
  for(const n of [imageCount,editionCount,catalogCount])if(typeof n==="number"&&Number.isInteger(n)&&n>0&&n<=250)return n;
  return null;
}

/** Scroll only for an accessible local document; external PDFs retain the paged reader. */
export function resolveReaderMode(input:{embedded:boolean;hasDocument:boolean;pageCount:number|null}):"scroll"|"paged" {
  if(!input.embedded||!input.hasDocument)return "paged";
  // Unknown page counts are resolved from PDF.js, never invented from catalog metadata.
  return input.pageCount===null||input.pageCount>0?"scroll":"paged";
}

export function offerResponseState(status:number,payload:unknown):"error"|"empty"|"offers" {
  if(status<200||status>=300||!Array.isArray(payload))return "error";
  return payload.length?"offers":"empty";
}
