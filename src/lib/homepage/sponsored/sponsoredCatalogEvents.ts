import type {
  SponsoredOfferClickEventPayload,
  SponsoredOfferViewEventPayload,
} from "@/lib/analytics/events";
import type { HomepageFeedItemWithSlot } from "./types";

export type SponsoredCampaignIdSources = {
  /** Explicitní campaignId z UI / props */
  campaignId?: string | null;
  /** Homepage slot meta (`sponsoredCampaignId`) */
  slotMeta?: HomepageFeedItemWithSlot | null;
};

/**
 * Normalizuje campaignId ze slot meta nebo explicitního vstupu.
 * Prázdné / neplatné hodnoty → `undefined` (bez pádu).
 */
export function resolveSponsoredCampaignId(
  sources: SponsoredCampaignIdSources,
): string | undefined {
  const candidates = [
    sources.campaignId,
    sources.slotMeta?.sponsoredCampaignId,
  ];

  for (const value of candidates) {
    if (typeof value !== "string") {
      continue;
    }
    const trimmed = value.trim();
    if (trimmed.length > 0) {
      return trimmed;
    }
  }

  return undefined;
}

export function withSponsoredCampaignId<T extends Record<string, unknown>>(
  payload: T,
  campaignId: string | undefined,
): T & { campaignId?: string } {
  if (!campaignId) {
    return payload;
  }
  return { ...payload, campaignId };
}

export type BuildSponsoredClickEventInput = {
  offerId: string;
  storeId?: string | null;
  storeName?: string | null;
  offerName?: string | null;
  placement?: string;
  sponsorLabel?: string | null;
  sponsorPriority?: number | null;
  position?: number | null;
  campaignId?: string | null;
  slotMeta?: HomepageFeedItemWithSlot | null;
};

export function buildSponsoredClickEventPayload(
  input: BuildSponsoredClickEventInput,
): SponsoredOfferClickEventPayload {
  const base: SponsoredOfferClickEventPayload = {
    offerId: input.offerId,
    storeId: input.storeId ?? null,
    storeName: input.storeName ?? input.storeId ?? null,
    offerName: input.offerName ?? null,
    placement: input.placement ?? "homepage",
    position: input.position ?? null,
    sponsored: true,
    sponsorLabel: input.sponsorLabel ?? null,
    sponsorPriority: input.sponsorPriority ?? null,
  };

  const campaignId = resolveSponsoredCampaignId({
    campaignId: input.campaignId,
    slotMeta: input.slotMeta,
  });

  return withSponsoredCampaignId(base, campaignId);
}

export type BuildSponsoredViewEventInput = {
  offerId: string;
  storeName: string;
  placement: string;
  sponsorLabel?: string | null;
  campaignId?: string | null;
  slotMeta?: HomepageFeedItemWithSlot | null;
};

export function buildSponsoredViewEventPayload(
  input: BuildSponsoredViewEventInput,
): SponsoredOfferViewEventPayload {
  const base: SponsoredOfferViewEventPayload = {
    offerId: input.offerId,
    storeName: input.storeName,
    placement: input.placement,
    sponsored: true,
  };

  const sponsorLabel =
    typeof input.sponsorLabel === "string" && input.sponsorLabel.trim()
      ? input.sponsorLabel.trim()
      : undefined;

  const withLabel = sponsorLabel ? { ...base, sponsorLabel } : base;

  const campaignId = resolveSponsoredCampaignId({
    campaignId: input.campaignId,
    slotMeta: input.slotMeta,
  });

  return withSponsoredCampaignId(withLabel, campaignId);
}
