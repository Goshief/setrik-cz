export type RetailerLegalStatus = "approved" | "pending" | "not_approved";

export type RetailerBranding = Readonly<{
  retailerId: string;
  label: string;
  fallbackLabel: string;
  legalStatus: RetailerLegalStatus;
  logoPath: string | null;
}>;

const BRANDING: Readonly<Record<string, RetailerBranding>> = Object.freeze({
  albert: Object.freeze({ retailerId: "albert", label: "Albert", fallbackLabel: "AL", legalStatus: "pending", logoPath: null }),
  billa: Object.freeze({ retailerId: "billa", label: "BILLA", fallbackLabel: "BI", legalStatus: "pending", logoPath: null }),
  teta: Object.freeze({ retailerId: "teta", label: "Teta", fallbackLabel: "TT", legalStatus: "pending", logoPath: null }),
  lidl: Object.freeze({ retailerId: "lidl", label: "Lidl", fallbackLabel: "LI", legalStatus: "pending", logoPath: null }),
  dm: Object.freeze({ retailerId: "dm", label: "dm", fallbackLabel: "DM", legalStatus: "pending", logoPath: null }),
  rossmann: Object.freeze({ retailerId: "rossmann", label: "ROSSMANN", fallbackLabel: "RO", legalStatus: "pending", logoPath: null }),
  tesco: Object.freeze({ retailerId: "tesco", label: "Tesco", fallbackLabel: "TE", legalStatus: "pending", logoPath: null }),
  kaufland: Object.freeze({ retailerId: "kaufland", label: "Kaufland", fallbackLabel: "KA", legalStatus: "pending", logoPath: null }),
  penny: Object.freeze({ retailerId: "penny", label: "PENNY", fallbackLabel: "PE", legalStatus: "pending", logoPath: null }),
  globus: Object.freeze({
    retailerId: "globus",
    label: "Globus",
    fallbackLabel: "GL",
    legalStatus: "approved",
    logoPath: "https://a.storyblok.com/f/228091/1417x1417/d1a7e3f8a7/logo_bily_podklad_bez_deskriptor.jpg/m/300x300/filters%3Afocal%28%29%3Aformat%28jpeg%29",
  }),
});

export function getRetailerBranding(retailerId: string): RetailerBranding {
  return BRANDING[retailerId] ?? Object.freeze({
    retailerId,
    label: retailerId || "Obchod",
    fallbackLabel: (retailerId || "?").slice(0, 2).toUpperCase(),
    legalStatus: "not_approved",
    logoPath: null,
  });
}

export function getApprovedLogoPath(retailerId: string): string | null {
  const brand = getRetailerBranding(retailerId);
  return brand.legalStatus === "approved" ? brand.logoPath : null;
}

export const RETAILER_BRANDING = BRANDING;
