export type ProductOfferSectionInput = {
  sourceType?: string | null;
  leafletId?: string | null;
};

export type ProductOfferSection = "leaflet" | "current";

export function classifyProductOfferSection(
  offer: ProductOfferSectionInput,
): ProductOfferSection {
  const sourceType = String(offer.sourceType ?? "").trim().toLowerCase();
  const leafletId = String(offer.leafletId ?? "").trim();
  return sourceType === "leaflet" || leafletId !== "" ? "leaflet" : "current";
}
