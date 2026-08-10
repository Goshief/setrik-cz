/**
 * Jednoduchá podkategorie podle `normalized_name` (malá písmena, bez diakritiky).
 * Pořadí pravidel je významné (první shoda vyhrává).
 */
export function computeSubcategory(normalizedName: string | null): string | null {
  if (normalizedName == null) return null;

  const n = normalizedName.trim().toLowerCase();
  if (n === "") return null;

  if (n.includes("maslo")) return "Máslo";
  if (n.includes("cola") || n.includes("pepsi")) return "Kolové nápoje";
  if (n.includes("jogurt")) return "Jogurty";
  if (n.includes("rohlik") || n.includes("chleb")) return "Pečivo";
  if (n.includes("sunka") || n.includes("salam")) return "Uzeniny";
  if (n.includes("kureci")) return "Drůbeží maso";

  return null;
}
