"use client";

import Link from "next/link";
import type { CSSProperties, ReactNode } from "react";
import {
  trackOfferCardClick,
  trackSponsoredOfferClick,
} from "@/lib/analytics/offerClickEvent";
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

  const handleClick = () => {
    if (!enableClickTracking) return;

    const base = {
      offerId,
      storeId,
      storeName,
      offerName,
      placement,
      position: null,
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
      return;
    }

    trackOfferCardClick(base);
  };

  const external = isExternalOfferHref(safeHref);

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
