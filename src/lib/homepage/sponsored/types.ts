export type HomepageSlotType = "organic" | "sponsored";

export type HomepageFeedItemWithSlot = {
  slotType: HomepageSlotType;
  disclosureRequired?: boolean;
  sponsoredCampaignId?: string | null;
  sponsoredLabel?: string | null;
};
