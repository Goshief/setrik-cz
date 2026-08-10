import type { BrandType } from "./brandTypeDerivation";

export type BrandTypeBadgePresentation = {
  label: string;
  shortLabel: string;
  tone: BrandType;
};

export function normalizeBrandTypeValue(value: unknown): BrandType | null {
  if (value == null) return null;
  const text = String(value).trim().toLowerCase();
  if (text === "private_label" || text === "manufacturer") {
    return text;
  }
  return null;
}

export function getBrandTypeBadgePresentation(
  value: unknown,
): BrandTypeBadgePresentation | null {
  const normalized = normalizeBrandTypeValue(value);
  if (normalized === "private_label") {
    return {
      label: "Privátní značka",
      shortLabel: "Privátní značka",
      tone: "private_label",
    };
  }
  if (normalized === "manufacturer") {
    return {
      label: "Značkový výrobce",
      shortLabel: "Výrobce",
      tone: "manufacturer",
    };
  }
  return null;
}
