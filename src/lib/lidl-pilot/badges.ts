import type { SourceItemDraft } from "./types";

export type LidlPilotBadge = "Leták" | "Pouze v prodejnách" | "Lidl Plus";

/** Pure mapping for future UI use. This module does not change the frontend. */
export function lidlPilotBadges(item: SourceItemDraft): LidlPilotBadge[] {
  const badges: LidlPilotBadge[] = [];
  if (item.source_type === "leaflet" && (item.price_type === "promo" || item.price_type === "club")) {
    badges.push("Leták");
  }
  if (item.source_type === "website" && item.sales_channel === "store") {
    badges.push("Pouze v prodejnách");
  }
  if (item.price_type === "club") badges.push("Lidl Plus");
  return badges;
}
