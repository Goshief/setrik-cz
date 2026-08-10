import type { RankedHomepageOffer } from "@/lib/homepageRelevance";
import type { HomepageViewerSignals } from "@/lib/homepageSignals";
import { defaultSponsoredLabel } from "./sponsoredDisclosure";
import type { HomepageFeedItemWithSlot } from "./types";
import {
  buildHomepageSponsoredCandidate,
  fetchActiveHomepageSponsoredCampaigns,
  type HomepageSponsoredCandidate,
  type SponsoredCampaignRow,
} from "./sponsoredEligibility";
import { recordHomepageSponsoredEvents, type HomepageSponsoredAnalyticsPayload } from "./sponsoredAnalytics";
import { compareStableOfferIdentity } from "@/lib/rankingContract";

export type { HomepageFeedItemWithSlot, HomepageSlotType } from "./types";

const MAX_SPONSORED_SLOTS_ATTEMPT = 8;

function cloneRanked(entry: RankedHomepageOffer): RankedHomepageOffer {
  return {
    ...entry,
    audit: { ...entry.audit, reasons: [...entry.audit.reasons] },
  };
}

function withOrganicMeta(entry: RankedHomepageOffer): RankedHomepageOffer {
  const next = cloneRanked(entry);
  return {
    ...next,
    slotMeta: { slotType: "organic" },
  };
}

function withSponsoredMeta(
  entry: RankedHomepageOffer,
  meta: Pick<HomepageFeedItemWithSlot, "sponsoredCampaignId" | "sponsoredLabel">,
): RankedHomepageOffer {
  const next = cloneRanked(entry);
  return {
    ...next,
    slotMeta: {
      slotType: "sponsored",
      disclosureRequired: true,
      sponsoredCampaignId: meta.sponsoredCampaignId ?? null,
      sponsoredLabel: meta.sponsoredLabel ?? null,
    },
  };
}

export type MergeHomepageSponsoredSlotsOptions = {
  viewer: HomepageViewerSignals;
  now?: Date;
  campaigns?: SponsoredCampaignRow[];
};

/**
 * Truth-ranked feed stays untouched for sorting; sponsored is injected only via explicit slots (BOD 70).
 */
export async function mergeHomepageSponsoredSlots(
  rankedOrganic: RankedHomepageOffer[],
  options: MergeHomepageSponsoredSlotsOptions,
): Promise<RankedHomepageOffer[]> {
  const now = options.now ?? new Date();
  const campaigns = options.campaigns ?? (await fetchActiveHomepageSponsoredCampaigns(now));

  const candidates: HomepageSponsoredCandidate[] = [];
  for (const entry of rankedOrganic) {
    const built = buildHomepageSponsoredCandidate(entry, options.viewer, campaigns, now);
    if (built) candidates.push(built);
  }

  candidates.sort((a, b) => {
    if (a.integrity !== b.integrity) {
      const order: Record<string, number> = { approved: 0, downgraded: 1, blocked: 2 };
      return order[a.integrity] - order[b.integrity];
    }
    if (b.effectivePriority !== a.effectivePriority) {
      return b.effectivePriority - a.effectivePriority;
    }
    return compareStableOfferIdentity(a.entry.offer, b.entry.offer);
  });

  const chosen: RankedHomepageOffer[] = [];
  const chosenIds = new Set<string>();
  for (const c of candidates) {
    if (chosen.length >= MAX_SPONSORED_SLOTS_ATTEMPT) break;
    const id = String(c.entry.offer.id);
    if (chosenIds.has(id)) continue;
    chosenIds.add(id);
    chosen.push(c.entry);
  }

  const organicBase = rankedOrganic.filter((row) => !chosenIds.has(String(row.offer.id)));

  const sponsoredPrepared = chosen.map((entry) => {
    const match = candidates.find((c) => String(c.entry.offer.id) === String(entry.offer.id));
    const label = defaultSponsoredLabel(match?.campaign?.disclosure_label);
    return withSponsoredMeta(entry, {
      sponsoredCampaignId: match?.campaign?.id ?? null,
      sponsoredLabel: label,
    });
  });

  const merged = interleaveSponsoredSlots(organicBase.map((e) => withOrganicMeta(e)), sponsoredPrepared);

  const sponsoredImpressions: HomepageSponsoredAnalyticsPayload[] = [];
  for (const row of merged) {
    if (row.slotMeta?.slotType !== "sponsored") continue;
    const campaignId = row.slotMeta.sponsoredCampaignId;
    if (!campaignId) continue;
    sponsoredImpressions.push({
      userId: options.viewer.userId,
      anonymousId: options.viewer.anonymousSessionId,
      campaignId,
      offerId: typeof row.offer.id === "number" ? row.offer.id : Number(row.offer.id),
      entityKey: row.offer.product_family_key ? String(row.offer.product_family_key) : null,
      eventType: "impression",
    });
  }
  recordHomepageSponsoredEvents(sponsoredImpressions);

  return merged;
}

/**
 * Rules: index 0 never sponsored; no consecutive sponsored; max 2 sponsored in first 10 positions;
 * ≥4 organic tiles between sponsored placements; dupes removed upstream.
 */
export function interleaveSponsoredSlots(
  organic: RankedHomepageOffer[],
  sponsored: RankedHomepageOffer[],
): RankedHomepageOffer[] {
  const organicQueue = [...organic];
  const sponsoredQueue = [...sponsored];
  const result: RankedHomepageOffer[] = [];

  let organicSinceLastSponsored = 0;
  let lastWasSponsored = false;

  const sponsoredInTop10 = () =>
    result.slice(0, 10).filter((r) => r.slotMeta?.slotType === "sponsored").length;

  while (organicQueue.length > 0 || sponsoredQueue.length > 0) {
    const anySponsoredAlready = result.some((r) => r.slotMeta?.slotType === "sponsored");
    /** First sponsored may appear after ≥1 organic tile; later sponsors need ≥4 organic tiles between. */
    const minOrganicGap = anySponsoredAlready ? 4 : 1;

    const canPlaceSponsored =
      sponsoredQueue.length > 0 &&
      result.length > 0 &&
      !lastWasSponsored &&
      organicSinceLastSponsored >= minOrganicGap &&
      (result.length >= 10 || sponsoredInTop10() < 2);

    if (result.length === 0) {
      result.push(organicQueue.shift()!);
      lastWasSponsored = false;
      organicSinceLastSponsored += 1;
      continue;
    }

    if (canPlaceSponsored) {
      const item = sponsoredQueue.shift()!;
      result.push(item);
      lastWasSponsored = true;
      organicSinceLastSponsored = 0;
      continue;
    }

    if (organicQueue.length > 0) {
      const item = organicQueue.shift()!;
      result.push(item);
      lastWasSponsored = false;
      organicSinceLastSponsored += 1;
      continue;
    }

    /** Cannot fit remaining sponsors under spacing rules — show as organic (truth-visible, no paid disclosure). */
    while (sponsoredQueue.length > 0) {
      const orphan = sponsoredQueue.shift()!;
      result.push(withOrganicMeta(orphan));
      lastWasSponsored = false;
      organicSinceLastSponsored += 1;
    }
  }

  return result;
}
