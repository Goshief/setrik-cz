export type RetailerLegalStatus = "approved" | "pending" | "not_approved";

export type RetailerBranding = {
  retailerId: string;
  label: string;
  fallbackLabel: string;
  legalStatus: RetailerLegalStatus;
  logoPath: string | null;
};

const BRANDING: Record<string, RetailerBranding> = {
  albert: { retailerId: "albert", label: "Albert", fallbackLabel: "AL", legalStatus: "pending", logoPath: null },
  billa: { retailerId: "billa", label: "BILLA", fallbackLabel: "BI", legalStatus: "pending", logoPath: null },
  teta: { retailerId: "teta", label: "Teta", fallbackLabel: "TT", legalStatus: "pending", logoPath: null },
  lidl: { retailerId: "lidl", label: "Lidl", fallbackLabel: "LI", legalStatus: "pending", logoPath: null },
  dm: { retailerId: "dm", label: "dm", fallbackLabel: "DM", legalStatus: "pending", logoPath: null },
  rossmann: { retailerId: "rossmann", label: "ROSSMANN", fallbackLabel: "RO", legalStatus: "pending", logoPath: null },
  tesco: { retailerId: "tesco", label: "Tesco", fallbackLabel: "TE", legalStatus: "pending", logoPath: null },
  kaufland: { retailerId: "kaufland", label: "Kaufland", fallbackLabel: "KA", legalStatus: "pending", logoPath: null },
  penny: { retailerId: "penny", label: "PENNY", fallbackLabel: "PE", legalStatus: "pending", logoPath: null },
  globus: { retailerId: "globus", label: "Globus", fallbackLabel: "GL", legalStatus: "pending", logoPath: null },
};

export function getRetailerBranding(retailerId: string): RetailerBranding {
  return BRANDING[retailerId] ?? {
    retailerId,
    label: retailerId || "Obchod",
    fallbackLabel: (retailerId || "?").slice(0, 2).toUpperCase(),
    legalStatus: "not_approved",
    logoPath: null,
  };
}

export function getApprovedLogoPath(retailerId: string): string | null {
  const brand = getRetailerBranding(retailerId);
  return brand.legalStatus === "approved" ? brand.logoPath : null;
}

export const RETAILER_BRANDING = Object.freeze(BRANDING);
