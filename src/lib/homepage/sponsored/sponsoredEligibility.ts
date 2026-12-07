import type { OfferRow } from "@/lib/offerDisplay";
import type { RankedHomepageOffer } from "@/lib/homepageRelevance";
import type { HomepageViewerSignals } from "@/lib/homepageSignals";
import { getSupabaseAdmin } from "@/lib/supabaseAdmin";
import {
  evaluateSponsoredPlacement,
  isSponsoredPlacementOnHomepage,
} from "@/lib/sponsoredPlacements";
import { evaluateSponsoredIntegrity, type SponsoredIntegrityDecision } from "./sponsoredIntegrity";

export type SponsoredCampaignRow = {
  id: string;
  sponsor_name: string;
  entity_key: string | null;
  offer_id: number | null;
  campaign_type: string;
  placement_type: string;
  boost_strength: number;
  starts_at: string | null;
  ends_at: string | null;
  budget: number | null;
  active: boolean;
  disclosure_label: string;
};

export type HomepageSponsoredCandidate = {
  entry: RankedHomepageOffer;
  editorialHomepage: boolean;
  campaign: SponsoredCampaignRow | null;
  integrity: SponsoredIntegrityDecision;
  effectivePriority: number;
};

function parseCampaignRows(data: unknown): SponsoredCampaignRow[] {
  if (!Array.isArray(data)) return [];
  return data
    .map((row) => {
      const r = row as Record<string, unknown>;
      const id = typeof r.id === "string" ? r.id : null;
      if (!id) return null;
      return {
        id,
        sponsor_name: String(r.sponsor_name ?? ""),
        entity_key: r.entity_key == null ? null : String(r.entity_key),
        offer_id: typeof r.offer_id === "number" ? r.offer_id : r.offer_id != null ? Number(r.offer_id) : null,
        campaign_type: String(r.campaign_type ?? "homepage"),
        placement_type: String(r.placement_type ?? "homepage_slot"),
        boost_strength: Number(r.boost_strength ?? 1),
        starts_at: r.starts_at == null ? null : String(r.starts_at),
        ends_at: r.ends_at == null ? null : String(r.ends_at),
        budget: r.budget == null ? null : Number(r.budget),
        active: Boolean(r.active),
        disclosure_label: String(r.disclosure_label ?? "Sponzorováno"),
      };
    })
    .filter((row): row is SponsoredCampaignRow => row != null && row.sponsor_name.length > 0);
}

function campaignActiveNow(row: SponsoredCampaignRow, now: Date): boolean {
  if (!row.active) return false;
  if (row.starts_at) {
    const s = new Date(row.starts_at);
    if (!Number.isNaN(s.getTime()) && now < s) return false;
  }
  if (row.ends_at) {
    const e = new Date(row.ends_at);
    if (!Number.isNaN(e.getTime()) && now >= e) return false;
  }
  return row.campaign_type === "homepage" && row.placement_type === "homepage_slot";
}

function offerMatchesCampaign(offer: OfferRow, row: SponsoredCampaignRow): boolean {
  if (row.offer_id != null && Number(offer.id) === Number(row.offer_id)) return true;
  const ek = row.entity_key?.trim();
  if (!ek) return false;
  const pk = offer.product_family_key ? String(offer.product_family_key).trim() : "";
  const ck = offer.comparable_group_key ? String(offer.comparable_group_key).trim() : "";
  return ek === pk || ek === ck;
}

const CAMPAIGN_CACHE_TTL_MS = 300_000;
const MISSING_CAMPAIGN_TABLE_CACHE_TTL_MS = 86_400_000;

type HomepageCampaignRead = {
  rows: SponsoredCampaignRow[];
  cacheTtlMs: number;
};

let campaignCache: { expires: number; rows: Promise<HomepageCampaignRead> } | undefined;

async function readHomepageCampaigns(): Promise<HomepageCampaignRead> {
  try {
    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase
      .from("sponsored_campaigns")
      .select(
        "id, sponsor_name, entity_key, offer_id, campaign_type, placement_type, boost_strength, starts_at, ends_at, budget, active, disclosure_label",
      )
      .eq("active", true)
      .eq("campaign_type", "homepage")
      .eq("placement_type", "homepage_slot");

    if (error) {
      // PostgREST PGRST205 means this optional campaign table is not present.
      // Remember that schema result for a day; keep other transient failures short.
      return {
        rows: [],
        cacheTtlMs: error.code === "PGRST205"
          ? MISSING_CAMPAIGN_TABLE_CACHE_TTL_MS
          : CAMPAIGN_CACHE_TTL_MS,
      };
    }
    return { rows: parseCampaignRows(data), cacheTtlMs: CAMPAIGN_CACHE_TTL_MS };
  } catch {
    return { rows: [], cacheTtlMs: CAMPAIGN_CACHE_TTL_MS };
  }
}

export async function fetchActiveHomepageSponsoredCampaigns(now = new Date()): Promise<SponsoredCampaignRow[]> {
  if (!campaignCache || campaignCache.expires <= Date.now()) {
    campaignCache = { expires: Date.now() + CAMPAIGN_CACHE_TTL_MS, rows: readHomepageCampaigns() };
  }
  const entry = campaignCache;
  const result = await entry.rows;
  entry.expires = Date.now() + result.cacheTtlMs;
  return result.rows.filter(row => campaignActiveNow(row, now));
}

export function resolveCampaignForOffer(
  offer: OfferRow,
  campaigns: SponsoredCampaignRow[],
): SponsoredCampaignRow | null {
  for (const row of campaigns) {
    if (offerMatchesCampaign(offer, row)) return row;
  }
  return null;
}

/**
 * Editorial homepage sponsored window + optional DB campaign match (BOD 70).
 */
export function buildHomepageSponsoredCandidate(
  entry: RankedHomepageOffer,
  viewer: HomepageViewerSignals,
  campaigns: SponsoredCampaignRow[],
  now = new Date(),
): HomepageSponsoredCandidate | null {
  const offer = entry.offer;

  const sponsoredRuntime = evaluateSponsoredPlacement(
    {
      sponsored: offer.editorial_sponsored,
      sponsored_priority: offer.editorial_sponsored_priority,
      sponsored_placement: offer.editorial_sponsored_placement,
      sponsored_starts_at: offer.editorial_sponsored_starts_at,
      sponsored_ends_at: offer.editorial_sponsored_ends_at,
      sponsored_store_id: offer.editorial_sponsored_store_id,
    },
    {
      now,
      storeId: offer.store_id,
      preferredStoreId: viewer.preferredStoreId,
      clickedStoreIds: viewer.clickHistory.clickedStores,
      clickedCategories: viewer.clickHistory.clickedCategories,
      offerCategory: offer.category,
    },
  );

  const editorialHomepage =
    Boolean(offer.editorial_sponsored) && isSponsoredPlacementOnHomepage(sponsoredRuntime);
  const campaign = resolveCampaignForOffer(offer, campaigns);
  const campaignEligible = campaign != null && campaignActiveNow(campaign, now);

  if (!editorialHomepage && !campaignEligible) return null;

  const integrity = evaluateSponsoredIntegrity(entry);
  if (integrity === "blocked") return null;

  const basePriority =
    (offer.editorial_sponsored_priority ?? 0) +
    (campaign?.boost_strength ?? 1) * 10 +
    sponsoredRuntime.targetingBoost;

  const effectivePriority = integrity === "downgraded" ? Math.max(0, basePriority - 35) : basePriority;

  return {
    entry,
    editorialHomepage,
    campaign,
    integrity,
    effectivePriority,
  };
}
