/** Badge na kartě / ve slotu — placené sponzorství, ne redakční doporučení. */
export const SPONSORED_DISCLOSURE_LABEL = "SPONZOROVÁNO";

/** Doplňující text u sponzorovaného formátu (vyhledávání, vysvětlující poznámka). */
export const SPONSORED_DISCLOSURE_NOTE =
  "Placené zvýraznění na tomto místě. Pořadí ostatních nabídek tím není ovlivněno.";

/** Krátký badge ve feedu vyhledávání — stejný význam jako {@link SPONSORED_DISCLOSURE_LABEL}. */
export const SPONSORED_SEARCH_BADGE = SPONSORED_DISCLOSURE_LABEL;

/** Poznámka ve feedu vyhledávání. */
export const SPONSORED_SEARCH_NOTE = SPONSORED_DISCLOSURE_NOTE;

function isTransparentDisclosureCopy(label: string): boolean {
  const lower = label.toLowerCase();
  return (
    lower.includes("sponzor") ||
    lower.includes("placen") ||
    lower.includes("reklam") ||
    lower.includes("placene")
  );
}

/**
 * UI štítek pro sponzorovaný slot — marketingové názvy kampaní nepoužijeme jako badge.
 * Analytics `sponsorLabel` zůstává odděleně.
 */
export function defaultSponsoredLabel(campaignLabel?: string | null): string {
  const trimmed = typeof campaignLabel === "string" ? campaignLabel.trim() : "";
  if (trimmed && isTransparentDisclosureCopy(trimmed)) {
    return trimmed;
  }
  return SPONSORED_DISCLOSURE_LABEL;
}
