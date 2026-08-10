import type { HomepageOfferEntry } from "@/lib/homepageOffersFeed";

export async function persistPromoBadgeMetadata(entries: HomepageOfferEntry[]): Promise<void> {
  // offers_raw in current schema does not have badge_* columns.
  // Keep runtime badge generation, but skip DB persistence.
  void entries;
}
