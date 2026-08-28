"use client";

import Link from "next/link";
import type { CSSProperties, ReactNode } from "react";
import {
  trackOfferCardClick,
  trackSponsoredOfferClick,
} from "@/lib/analytics/offerClickEvent";
import { trackEvent } from "@/lib/analytics/client";
import { isExternalOfferHref, isValidOfferHref } from "@/lib/resolveOfferDetailHref";

type Props = {
  href: string;
  className?: string;
  style?: CSSProperties;
  "aria-label": string;
  children: ReactNode;
  offerId: string;
  storeId: string | null;
  storeName: string;
  offerName: string;
  placement: string;
  isSponsored: boolean;
  sponsorLabel?: string | null;
  sponsorPriority?: number | null;
  sponsoredCampaignId?: string | null;
  enableClickTracking: boolean;
};

function currentSearchQuery(): string | null {
  try {
    const q = new URLSearchParams(window.location.search).get("q");
    return q?.trim() || null;
  } catch {
    return null;
  }
}

export function ProductCardDetailLink({
  href,
  className,
  style,
  "aria-label": ariaLabel,
  children,
  offerId,
  storeId,
  storeName,
  offerName,
  placement,
  isSponsored,
  sponsorLabel,
  sponsorPriority,
  sponsoredCampaignId,
  enableClickTracking,
}: Props) {
  const safeHref = isValidOfferHref(href) ? href.trim() : "/hledani";
  const external = isExternalOfferHref(safeHref);

  const handleClick = () => {
    if (!enableClickTracking) return;

    const searchQuery = currentSearchQuery();
    const base = {
      offerId,
      storeId,
      storeName,
      offerName,
      placement,
      position: null,
      searchQuery,
      search_query: searchQuery,
    };

    if (isSponsored) {
      trackSponsoredOfferClick({
        ...base,
        sponsored: true,
        sponsorLabel: sponsorLabel ?? null,
        sponsorPriority: sponsorPriority ?? null,
        ...(sponsoredCampaignId?.trim()
          ? { campaignId: sponsoredCampaignId.trim() }
          : {}),
      });
    } else {
      trackOfferCardClick(base);
    }

    if (searchQuery) {
      trackEvent("search_result_clicked", {
        offerId,
        storeId,
        search_query: searchQuery,
        placement,
      });
    }
    if (external) {
      trackEvent("external_link_clicked", {
        offerId,
        href: safeHref,
        placement,
      });
    }
  };

  if (external) {
    return (
      <a
        href={safeHref}
        className={className}
        style={style}
        aria-label={ariaLabel}
        target="_blank"
        rel="noopener noreferrer"
        data-testid="offer-card-link"
        onClick={handleClick}
      >
        {children}
      </a>
    );
  }

  return (
    <Link
      href={safeHref}
      className={className}
      style={style}
      aria-label={ariaLabel}
      data-testid="offer-card-link"
      onClick={handleClick}
    >
      {children}
    </Link>
  );
}
