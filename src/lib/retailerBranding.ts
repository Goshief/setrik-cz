export type RetailerLegalStatus = "approved" | "pending" | "not_approved";
export type RetailerAssetKind = "custom" | "official" | null;
export type RetailerCategory = "supermarket" | "drogerie" | "other";

export type RetailerBranding = Readonly<{
  retailerId: string;
  label: string;
  fallbackLabel: string;
  legalStatus: RetailerLegalStatus;
  assetKind: RetailerAssetKind;
  logoPath: string | null;
  color: string;
  category: RetailerCategory;
}>;

const BRANDING: Readonly<Record<string, RetailerBranding>> = Object.freeze({
  albert: Object.freeze({ retailerId: "albert", label: "Albert", fallbackLabel: "Albert", legalStatus: "pending", assetKind: "custom", logoPath: "/store-logos/custom-albert.svg", color: "#1677d2", category: "supermarket" }),
  billa: Object.freeze({ retailerId: "billa", label: "BILLA", fallbackLabel: "BILLA", legalStatus: "pending", assetKind: "custom", logoPath: "/store-logos/custom-billa.svg", color: "#f2b705", category: "supermarket" }),
  teta: Object.freeze({ retailerId: "teta", label: "Teta", fallbackLabel: "Teta", legalStatus: "pending", assetKind: "custom", logoPath: "/store-logos/custom-teta.svg", color: "#7b3fbb", category: "drogerie" }),
  lidl: Object.freeze({ retailerId: "lidl", label: "Lidl", fallbackLabel: "Lidl", legalStatus: "pending", assetKind: "custom", logoPath: "/store-logos/custom-lidl.svg", color: "#1856a8", category: "supermarket" }),
  dm: Object.freeze({ retailerId: "dm", label: "dm", fallbackLabel: "dm", legalStatus: "pending", assetKind: "custom", logoPath: "/store-logos/custom-dm.svg", color: "#e83386", category: "drogerie" }),
  rossmann: Object.freeze({ retailerId: "rossmann", label: "Rossmann", fallbackLabel: "Rossmann", legalStatus: "pending", assetKind: "custom", logoPath: "/store-logos/custom-rossmann.svg", color: "#df292d", category: "drogerie" }),
  tesco: Object.freeze({ retailerId: "tesco", label: "Tesco", fallbackLabel: "Tesco", legalStatus: "pending", assetKind: "custom", logoPath: "/store-logos/custom-tesco.svg", color: "#1456a0", category: "supermarket" }),
  kaufland: Object.freeze({ retailerId: "kaufland", label: "Kaufland", fallbackLabel: "Kaufland", legalStatus: "pending", assetKind: "custom", logoPath: "/store-logos/custom-kaufland.svg", color: "#f06418", category: "supermarket" }),
  penny: Object.freeze({ retailerId: "penny", label: "PENNY", fallbackLabel: "PENNY", legalStatus: "pending", assetKind: "custom", logoPath: "/store-logos/custom-penny.svg", color: "#159447", category: "supermarket" }),
  globus: Object.freeze({ retailerId: "globus", label: "Globus", fallbackLabel: "Globus", legalStatus: "approved", assetKind: "custom", logoPath: "/store-logos/custom-globus.svg", color: "#c98a35", category: "supermarket" }),
});

export function getRetailerBranding(retailerId: string): RetailerBranding {
  return BRANDING[retailerId] ?? Object.freeze({
    retailerId,
    label: retailerId || "Obchod",
    fallbackLabel: retailerId || "Obchod",
    legalStatus: "not_approved",
    assetKind: null,
    logoPath: null,
    color: "#64748b",
    category: "other",
  });
}

// Custom Šetřík alternatives are always displayable because they are our own artwork.
// Official brand assets remain gated behind an explicit approved legal status.
export function getApprovedLogoPath(retailerId: string): string | null {
  const brand = getRetailerBranding(retailerId);
  if (brand.assetKind === "custom") return brand.logoPath;
  return brand.assetKind === "official" && brand.legalStatus === "approved" ? brand.logoPath : null;
}

export const RETAILER_BRANDING = BRANDING;
