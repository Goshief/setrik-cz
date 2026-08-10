/**
 * BOD 99 — transparentnost sponsored / editorial / admin boost vs organic feed.
 * Jednotný výstup pro OfferRouteDTO.extensions.sponsored (export + homepage slot vrstva).
 */

import type { OfferRow } from "@/lib/offerDisplay";
import { isFeaturedPlacementOnSurface } from "@/lib/featuredPlacements";
import type {
  HomepageFeedItemWithSlot,
  HomepageSlotType,
} from "@/lib/homepage/sponsored/types";
import {
  defaultSponsoredLabel,
  SPONSORED_DISCLOSURE_LABEL,
} from "@/lib/homepage/sponsored/sponsoredDisclosure";

export const BOD99_SPONSORED_TRANSPARENCY_VERSION =
  "bod99.sponsored_transparency.v1" as const;

export type RankingOrigin =
  | "organic"
  | "sponsored"
  | "admin_boost"
  | "editorial"
  | "mixed"
  | "unknown";

export type SponsoredTransparencySnapshot = {
  contract_version: typeof BOD99_SPONSORED_TRANSPARENCY_VERSION;
  rankingOrigin: RankingOrigin;
  isSponsored: boolean;
  sponsorshipLabel: string;
  sponsorshipReason: string;
  transparencyRequired: boolean;
};

export type ResolveSponsoredTransparencyOpts = {
  /** Pouze auditní testy — simuluje neklasifikovatelný původ (nikdy production). */
  auditForceUnknown?: boolean;
};

function trimStr(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

/**
 * Odvození transparentnostního snapshotu z řádku nabídky a volitelné slot vrstvy (BOD 70).
 */
export function resolveSponsoredTransparency(
  raw: OfferRow,
  slotMeta?: HomepageFeedItemWithSlot | null,
  opts?: ResolveSponsoredTransparencyOpts,
): SponsoredTransparencySnapshot {
  if (opts?.auditForceUnknown) {
    return {
      contract_version: BOD99_SPONSORED_TRANSPARENCY_VERSION,
      rankingOrigin: "unknown",
      isSponsored: false,
      sponsorshipLabel: "Nejednoznačný původ řazení",
      sponsorshipReason:
        "audit_force_unknown — synthetic classification gap (test-only flag)",
      transparencyRequired: true,
    };
  }

  const slotSponsored = slotMeta?.slotType === "sponsored";
  const editorialSponsored = Boolean(raw.editorial_sponsored);
  const featuredHomepage = isFeaturedPlacementOnSurface(
    {
      enabled: Boolean(raw.editorial_featured),
      slotType: raw.editorial_featured_slot_type,
      placement: raw.editorial_featured_placement,
    },
    "homepage",
  );
  const manualRank =
    raw.editorial_manual_rank != null && Number.isFinite(Number(raw.editorial_manual_rank));

  const isSponsored = slotSponsored || editorialSponsored;

  let rankingOrigin: RankingOrigin = "organic";

  if (slotSponsored && (editorialSponsored || featuredHomepage || manualRank)) {
    rankingOrigin = "mixed";
  } else if (slotSponsored) {
    rankingOrigin = "sponsored";
  } else if (editorialSponsored) {
    rankingOrigin = "admin_boost";
  } else if (manualRank) {
    rankingOrigin = "admin_boost";
  } else if (featuredHomepage) {
    rankingOrigin = "editorial";
  }

  const transparencyRequired = rankingOrigin !== "organic";

  let sponsorshipLabel = "";
  let sponsorshipReason = "organic_feed_ranking";

  if (rankingOrigin === "sponsored" || rankingOrigin === "mixed") {
    sponsorshipLabel = defaultSponsoredLabel(slotMeta?.sponsoredLabel ?? null);
    const parts: string[] = [];
    if (slotSponsored) {
      parts.push(
        `homepage_slot:${slotMeta?.slotType ?? "?"}${slotMeta?.sponsoredCampaignId ? `:campaign=${slotMeta.sponsoredCampaignId}` : ""}`,
      );
    }
    if (editorialSponsored) parts.push("editorial_sponsored_flag");
    if (featuredHomepage) parts.push("editorial_featured_homepage");
    if (manualRank) parts.push(`manual_rank:${String(raw.editorial_manual_rank)}`);
    sponsorshipReason = parts.length ? parts.join("|") : SPONSORED_DISCLOSURE_LABEL;
  } else if (rankingOrigin === "admin_boost") {
    sponsorshipLabel = "Zvýraznění administrátorem";
    sponsorshipReason = editorialSponsored
      ? "editorial_sponsored_flag_without_sponsored_slot_or_slot_organic"
      : manualRank
        ? "editorial_manual_rank"
        : "admin_boost_signal";
  } else if (rankingOrigin === "editorial") {
    sponsorshipLabel = "Editorialní doporučení";
    sponsorshipReason = "editorial_featured_homepage_placement";
  }

  if (transparencyRequired && !trimStr(sponsorshipLabel)) {
    sponsorshipLabel = SPONSORED_DISCLOSURE_LABEL;
  }

  return {
    contract_version: BOD99_SPONSORED_TRANSPARENCY_VERSION,
    rankingOrigin,
    isSponsored,
    sponsorshipLabel,
    sponsorshipReason,
    transparencyRequired,
  };
}

/** Nesmí vrátit tichý průchod pro placené/zvýrazněné řádky bez štítku. */
export function assertTransparencyDisclosure(
  snapshot: SponsoredTransparencySnapshot,
): void {
  if (!snapshot.transparencyRequired) return;
  if (!trimStr(snapshot.sponsorshipLabel)) {
    throw new Error(
      `bod99: transparencyRequired rankOrigin=${snapshot.rankingOrigin} missing sponsorshipLabel`,
    );
  }
  if (!trimStr(snapshot.sponsorshipReason)) {
    throw new Error(
      `bod99: transparencyRequired rankOrigin=${snapshot.rankingOrigin} missing sponsorshipReason`,
    );
  }
}

/**
 * Payload do `OfferRouteDTO.extensions.sponsored` — slot vrstva + bod99 snapshot (export i homepage přes stejný helper).
 */
export function buildSponsoredExtensionPayload(
  raw: OfferRow,
  slotMeta?: HomepageFeedItemWithSlot | null,
  opts?: ResolveSponsoredTransparencyOpts,
): Record<string, unknown> {
  const transparency = resolveSponsoredTransparency(raw, slotMeta, opts);
  assertTransparencyDisclosure(transparency);

  const slotPayload = slotMeta
    ? {
        slotType: slotMeta.slotType,
        disclosureRequired: slotMeta.disclosureRequired ?? undefined,
        sponsoredCampaignId: slotMeta.sponsoredCampaignId ?? null,
        sponsoredLabel: slotMeta.sponsoredLabel ?? null,
      }
    : null;

  return {
    slot: slotPayload,
    bod99_transparency: transparency,
  };
}

function isSlotType(value: unknown): value is HomepageSlotType {
  return value === "organic" || value === "sponsored";
}

/**
 * Sjednocení legacy `extensions.sponsored` vstupů (root slotMeta, legacy slot string, campaign_id)
 * na jednotný payload včetně `bod99_transparency`.
 */
export function coerceSponsoredRouteExtension(
  raw: OfferRow,
  sponsored: Record<string, unknown> | null | undefined,
): Record<string, unknown> | null {
  if (sponsored == null) return null;

  const nestedTransparency = sponsored.bod99_transparency;
  if (nestedTransparency != null && typeof nestedTransparency === "object") {
    assertTransparencyDisclosure(nestedTransparency as SponsoredTransparencySnapshot);
    return sponsored as Record<string, unknown>;
  }

  let slotMeta: HomepageFeedItemWithSlot | null = null;

  const slotNested = sponsored.slot;
  if (
    slotNested != null &&
    typeof slotNested === "object" &&
    isSlotType((slotNested as HomepageFeedItemWithSlot).slotType)
  ) {
    slotMeta = slotNested as HomepageFeedItemWithSlot;
  } else if (isSlotType(sponsored.slotType)) {
    slotMeta = {
      slotType: sponsored.slotType,
      disclosureRequired:
        typeof sponsored.disclosureRequired === "boolean"
          ? sponsored.disclosureRequired
          : undefined,
      sponsoredCampaignId:
        sponsored.sponsoredCampaignId != null ? String(sponsored.sponsoredCampaignId) : null,
      sponsoredLabel:
        sponsored.sponsoredLabel != null ? String(sponsored.sponsoredLabel) : null,
    };
  } else if (
    typeof sponsored.slot === "string" ||
    sponsored.campaign_id != null
  ) {
    slotMeta = {
      slotType: "sponsored",
      sponsoredCampaignId:
        sponsored.campaign_id != null ? String(sponsored.campaign_id) : null,
      sponsoredLabel:
        sponsored.sponsoredLabel != null ? String(sponsored.sponsoredLabel) : null,
    };
  }

  return buildSponsoredExtensionPayload(raw, slotMeta);
}
