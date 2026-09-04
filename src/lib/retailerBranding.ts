export type RetailerLegalStatus = "approved" | "pending" | "not_approved";
export type RetailerAssetKind = "custom" | "official" | null;

export type RetailerBranding = Readonly<{
  retailerId: string;
  label: string;
  fallbackLabel: string;
  legalStatus: RetailerLegalStatus;
  assetKind: RetailerAssetKind;
  logoPath: string | null;
}>;

const BRANDING: Readonly<Record<string, RetailerBranding>> = Object.freeze({
  albert: Object.freeze({ retailerId: "albert", label: "Albert", fallbackLabel: "AL", legalStatus: "pending", assetKind: "custom", logoPath: "/store-logos/custom-albert.svg" }),
  billa: Object.freeze({ retailerId: "billa", label: "BILLA", fallbackLabel: "BI", legalStatus: "pending", assetKind: "custom", logoPath: "/store-logos/custom-billa.svg" }),
  teta: Object.freeze({ retailerId: "teta", label: "Teta", fallbackLabel: "TT", legalStatus: "pending", assetKind: "custom", logoPath: "/store-logos/custom-teta.svg" }),
  lidl: Object.freeze({ retailerId: "lidl", label: "Lidl", fallbackLabel: "LI", legalStatus: "pending", assetKind: "custom", logoPath: "/store-logos/custom-lidl.svg" }),
  dm: Object.freeze({ retailerId: "dm", label: "dm", fallbackLabel: "DM", legalStatus: "pending", assetKind: "custom", logoPath: "/store-logos/custom-dm.svg" }),
  rossmann: Object.freeze({ retailerId: "rossmann", label: "ROSSMANN", fallbackLabel: "RO", legalStatus: "pending", assetKind: "custom", logoPath: "/store-logos/custom-rossmann.svg" }),
  tesco: Object.freeze({ retailerId: "tesco", label: "Tesco", fallbackLabel: "TE", legalStatus: "pending", assetKind: "custom", logoPath: "/store-logos/custom-tesco.svg" }),
  kaufland: Object.freeze({ retailerId: "kaufland", label: "Kaufland", fallbackLabel: "KA", legalStatus: "pending", assetKind: "custom", logoPath: "/store-logos/custom-kaufland.svg" }),
  penny: Object.freeze({ retailerId: "penny", label: "PENNY", fallbackLabel: "PE", legalStatus: "pending", assetKind: "custom", logoPath: "/store-logos/custom-penny.svg" }),
  globus: Object.freeze({ retailerId: "globus", label: "Globus", fallbackLabel: "GL", legalStatus: "approved", assetKind: "custom", logoPath: "/store-logos/custom-globus.svg" }),
});

export function getRetailerBranding(retailerId: string): RetailerBranding {
  return BRANDING[retailerId] ?? Object.freeze({
    retailerId,
    label: retailerId || "Obchod",
    fallbackLabel: (retailerId || "?").slice(0, 2).toUpperCase(),
    legalStatus: "not_approved",
    assetKind: null,
    logoPath: null,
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
