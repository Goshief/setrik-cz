"use client";

import Link from "next/link";
import { OfferCardImageWithFallback } from "@/components/OfferCardImageWithFallback";
import { OfferShoppingActions } from "@/components/shopping/OfferShoppingActions";
import { trackOfferInteraction } from "@/lib/analytics/client";
import type { OfferRow } from "@/lib/offerDisplay";
import { cardForOfferFromServerMap } from "@/lib/mapOfferToProductCard";
import type { ProductCardData } from "@/components/prehled/types";
import { resolveOfferPrice } from "@/domain/offers/priceModel";
import { parsePrice } from "@/lib/parsePrice";
import { formatOfferPackaging } from "@/lib/offerPackaging";
import { comparableUnitPriceForPrice } from "@/lib/comparableUnitPrice";
import dashboard from "./referenceDashboard.module.css";

type Props = {
  offers: OfferRow[];
  statusDateYmd: string;
  productCardsByOfferId?: Record<string, ProductCardData>;
  maxCards?: number;
  ariaLabel?: string;
  showImageDebug?: boolean;
};

const MAX_CARDS = 18;
const priceFormatter = new Intl.NumberFormat("cs-CZ", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const amountFormatter = new Intl.NumberFormat("cs-CZ", { minimumFractionDigits: 0, maximumFractionDigits: 2 });

function formatKc(value: number): string { return `${priceFormatter.format(value)} Kč`; }
function formatSavingsKc(value: number): string { return `${amountFormatter.format(value)} Kč`; }
function formatUnitPriceUnit(value: string): string {
  return value.trim().replace(/^(?:CZK|Kč)\s*\/\s*/i, "").replace(/^\/+/, "").trim();
}
function daysUntilValidFrom(offer: OfferRow): number | null {
  const vf = offer.valid_from;
  if (vf == null || vf === "") return null;
  const d = new Date(String(vf));
  if (Number.isNaN(d.getTime())) return null;
  const today = new Date();
  const day = (x: Date) => Date.UTC(x.getFullYear(), x.getMonth(), x.getDate());
  const diff = Math.ceil((day(d) - day(today)) / 86400000);
  return diff > 0 ? diff : null;
}
function storeLine(offer: OfferRow, card: ProductCardData): string {
  const raw = offer as Record<string, unknown>;
  const loc = typeof raw.location_label === "string" && raw.location_label.trim() !== "" ? raw.location_label.trim() : null;
  return loc ? `${card.store} · ${loc}` : card.store;
}
function validityLine(card: ProductCardData): string | null {
  if (card.validFrom && card.validUntil) return `Platí ${card.validFrom}–${card.validUntil}`;
  if (card.validUntil) return `Platí do ${card.validUntil}`;
  if (card.validFrom) return `Platí od ${card.validFrom}`;
  return null;
}

export function HomeOfferCarousel({ offers, statusDateYmd, productCardsByOfferId, maxCards = MAX_CARDS, ariaLabel = "Výběr nabídek", showImageDebug = false }: Props) {
  const slice = offers.slice(0, Math.max(0, maxCards));
  return (
    <div className={dashboard.carouselWrap}>
      <ul className={dashboard.carousel} aria-label={ariaLabel}>
        {slice.map((offer, index) => {
          const card = cardForOfferFromServerMap(offer, index, statusDateYmd, productCardsByOfferId);
          const href = card.detailPath;
          if (!href) return null;
          const packaging = formatOfferPackaging(offer);
          const validity = validityLine(card);
          const waitDays = daysUntilValidFrom(offer);
          const promoLabel = card.promoBadge ?? (card.status === "wait" && waitDays != null ? waitDays === 1 ? "Za 1 den" : `Za ${waitDays} dní` : null);
          const publicPrice = resolveOfferPrice(offer, "shopping", statusDateYmd);
          const mainPrice = publicPrice.effectivePrice ?? card.currentPrice;
          const recomputedUnitPrice = comparableUnitPriceForPrice(offer, mainPrice);
          const displayedUnitPrice = recomputedUnitPrice.value != null && recomputedUnitPrice.unitLabel != null ? recomputedUnitPrice : { value: card.unitPriceValue, unitLabel: card.unitPriceUnit };
          const referencePrice = publicPrice.referencePrice;
          const savings = referencePrice != null && referencePrice > mainPrice ? Math.round((referencePrice - mainPrice) * 100) / 100 : null;
          const savingsPercent = savings != null && referencePrice != null ? Math.round((savings / referencePrice) * 100) : null;
          const loyaltyPrice = card.hasLoyaltyCard ? parsePrice(offer.price_with_loyalty_card) : null;
          const showLoyaltyPrice = loyaltyPrice != null && Math.abs(loyaltyPrice - mainPrice) > 0.009;
          const badge = savingsPercent != null && savingsPercent > 0 ? `-${savingsPercent} %` : promoLabel;

          return (
            <li key={`${String(offer.id)}-${index}`} className={dashboard.card} data-testid="homepage-offer-card" data-offer-id={String(offer.id)} data-store-id={offer.store_id != null ? String(offer.store_id) : undefined} data-category={offer.category ?? undefined} data-placement="homepage_carousel">
              <div className={dashboard.cardImageWrap}>
                {badge ? <span className={dashboard.cardPromo}>{badge}</span> : null}
                {showImageDebug && card.imageUrl ? <span className={dashboard.cardImageDebug}>Má obrázek</span> : null}
                <OfferCardImageWithFallback
                  primary={card.imageUrl}
                  fallback={card.imageFallbackUrl}
                  alt={card.name}
                  className={dashboard.cardImage}
                  loading="lazy"
                  illustrativeLabel="Ilustrační foto"
                  placeholder={<div className={dashboard.cardImagePlaceholder}><span>Bez obrázku</span></div>}
                />
              </div>
              <div className={dashboard.cardBody}>
                <p className={dashboard.cardStore}>{storeLine(offer, card)}</p>
                <h3 className={dashboard.cardTitle}>{card.name}</h3>
                {packaging ? <p className={dashboard.cardPackaging} data-testid="homepage-offer-packaging">{packaging}</p> : null}
                {validity ? <p className={dashboard.cardValidity}>{validity}</p> : null}
                <div className={dashboard.cardPriceBlock}>
                  <p className={dashboard.cardPrice}>{formatKc(mainPrice)}</p>
                  {referencePrice != null ? <p className={dashboard.cardReferencePrice}><s>{formatKc(referencePrice)}</s></p> : null}
                  {savings != null && savingsPercent != null ? <p className={dashboard.cardSavings}>Ušetříte {formatSavingsKc(savings)} ({savingsPercent} %)</p> : null}
                  {displayedUnitPrice.value != null && displayedUnitPrice.unitLabel ? <p className={dashboard.cardUnitPrice}>{formatKc(displayedUnitPrice.value)} / {formatUnitPriceUnit(displayedUnitPrice.unitLabel)}</p> : null}
                  {showLoyaltyPrice ? <p className={dashboard.cardLoyaltyPrice}>Klubová cena {formatKc(loyaltyPrice)}</p> : null}
                </div>
                {card.recommendationReason ? <p className={dashboard.cardRecommendation}>{card.recommendationReason}</p> : null}
                <Link
                  href={href}
                  className={dashboard.cardDetailCta}
                  onClick={() => {
                    try {
                      trackOfferInteraction("click", {
                        offerId: String(offer.id),
                        storeId: offer.store_id != null ? String(offer.store_id) : null,
                        category: offer.category ?? null,
                        placement: "homepage_carousel",
                      });
                    } catch {
                      /* ignore */
                    }
                  }}
                >
                  Zobrazit akci
                </Link>
              </div>
              <div className={dashboard.cardShoppingAction}>
                <OfferShoppingActions offer={offer} layout="card" labelAdd="Přidat do košíku" labelInList="V seznamu" />
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
