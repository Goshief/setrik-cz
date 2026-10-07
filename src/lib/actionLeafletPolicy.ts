/** Shared by official discovery and public reads, including legacy catalog rows. */
export function isActionLeaflet(retailerId: string, title: string): boolean {
  const label = title.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  if (/katalog|magazin|dalsi nabidka|cen v klidu|spotrebni zbozi|hity tydne/.test(label)) return false;
  if (retailerId === "lidl") return /akcni letak/.test(label);
  if (retailerId === "kaufland") return /akcni letak|hypermarket/.test(label);
  return /letak/.test(label);
}

function ymd(day: string, month: string, year: string): string | null {
  const value = `${year}-${month.padStart(2, "0")}-${day.padStart(2, "0")}`;
  const date = new Date(`${value}T00:00:00Z`);
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value ? value : null;
}

/** Official titles can be narrower than overview metadata (e.g. Lidl Mon–Wed). */
export function leafletTitleValidity(title: string): { validFrom: string; validTo: string } | null {
  const match = /(\d{1,2})\s*\.\s*(\d{1,2})\s*\.\s*(?:(\d{4})\s*)?[-–—]\s*(\d{1,2})\s*\.\s*(\d{1,2})\s*\.\s*(\d{4})/.exec(title);
  if (!match) return null;
  const endYear = match[6];
  const startYear = match[3] ?? String(Number(endYear) - (Number(match[2]) > Number(match[5]) ? 1 : 0));
  const validFrom = ymd(match[1], match[2], startYear);
  const validTo = ymd(match[4], match[5], endYear);
  return validFrom && validTo && validFrom <= validTo ? { validFrom, validTo } : null;
}
