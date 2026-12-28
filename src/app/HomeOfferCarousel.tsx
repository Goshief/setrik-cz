"use client";

import Link from "next/link";
import type { CSSProperties } from "react";
import { getRetailerBranding } from "@/lib/retailerBranding";
import { isExplicitSponsoredOffer } from "@/lib/publicOfferApi";
import { SPONSORED_DISCLOSURE_LABEL } from "@/lib/homepage/sponsored/sponsoredDisclosure";
import { offerCategoryIllustration } from "@/lib/offerCategoryIllustration";
import { OfferCardImageWithFallback } from "@/components/OfferCardImageWithFallback";
import { useCatalogWatchlist } from "@/hooks/useCatalogWatchlist";
import { OfferShoppingActions } from "@/components/shopping/OfferShoppingActions";
import type { OfferRow } from "@/lib/offerDisplay";
import { cardForOfferFromServerMap } from "@/lib/mapOfferToProductCard";
import type { ProductCardData } from "@/components/prehled/types";
import { resolveOfferPrice } from "@/domain/offers/priceModel";
import { parsePrice } from "@/lib/parsePrice";
import { formatOfferPackaging } from "@/lib/offerPackaging";
import { comparableUnitPriceForPrice } from "@/lib/comparableUnitPrice";
import { HomeRecommendedProductsLive } from "./HomeRecommendedProductsLive";
import landing from "./homeLanding.module.css";
import productStyles from "./HomeCenitoBlocks.module.css";

type Props = {
  offers: OfferRow[];
  statusDateYmd: string;
  /** Předpočítáno na serveru (URL obrázků z enrich). */
  productCardsByOfferId?: Record<string, ProductCardData>;
  /** Homepage používá 18; stránkovaný přehled předá velikost své stránky. */
  maxCards?: number;
  ariaLabel?: string;
  /** Interní kontrola důvěryhodných obrázků; produkční volající ji nezapíná. */
  showImageDebug?: boolean;
  /** True when the offers database could not be queried. Empty success is false. */
  unavailable?: boolean;
  loading?: boolean;
  /** Only the Recommended Products block gets the highlighted compact card design. */
  variant?: "default" | "recommended";
  /** Render the homepage current offers as a responsive five-column grid. */
  grid?: boolean;
  showWatchlist?: boolean;
};

const MAX_CARDS = 18;

const priceFormatter = new Intl.NumberFormat("cs-CZ", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

const amountFormatter = new Intl.NumberFormat("cs-CZ", {
  minimumFractionDigits: 0,
  maximumFractionDigits: 2,
});

function formatKc(value: number): string {
  return `${priceFormatter.format(value)} Kč`;
}

function formatSavingsKc(value: number): string {
  return `${amountFormatter.format(value)} Kč`;
}

function formatUnitPriceUnit(value: string): string {
  return value
    .trim()
    .replace(/^(?:CZK|Kč)\s*\/\s*/i, "")
    .replace(/^\/+/, "")
    .trim();
}

function daysUntilValidFrom(offer: OfferRow): number | null {
  const vf = offer.valid_from;
  if (vf == null || vf === "") return null;
  const d = new Date(String(vf));
  if (Number.isNaN(d.getTime())) return null;
  const today = new Date();
  const day = (x: Date) =>
    Date.UTC(x.getFullYear(), x.getMonth(), x.getDate());
  const diff = Math.ceil((day(d) - day(today)) / 86400000);
  return diff > 0 ? diff : null;
}

function storeLine(offer: OfferRow, card: ProductCardData): string {
  const raw = offer as Record<string, unknown>;
  const loc =
    typeof raw.location_label === "string" && raw.location_label.trim() !== ""
      ? raw.location_label.trim()
      : null;
  const store = card.store;
  if (loc) return `${store} · ${loc}`;
  return store;
}

function validityLine(card: ProductCardData): string | null {
  if (card.validFrom && card.validUntil) {
    return `Platí ${card.validFrom}–${card.validUntil}`;
  }
  if (card.validUntil) return `Platí do ${card.validUntil}`;
  if (card.validFrom) return `Platí od ${card.validFrom}`;
  return null;
}

export function HomeOfferCarousel({
  offers,
  statusDateYmd,
  productCardsByOfferId,
  maxCards = MAX_CARDS,
  ariaLabel = "Výběr nabídek",
  showImageDebug = false,
  unavailable = false,
  loading = false,
  variant = "default",
  grid = false,
  showWatchlist = false,
}: Props) {
  const watchlist = useCatalogWatchlist(showWatchlist);
  const slice = offers.slice(0, Math.max(0, maxCards));

  if (slice.length === 0) {
    return (
      <HomeRecommendedProductsLive
        initialOffers={[]}
        layout="carousel"
        maxCards={Math.max(1, maxCards)}
        unavailable={unavailable}
        loading={loading}
      />
    );
  }

  return (
    <div className={`${landing.carouselWrap} ${variant === "recommended" ? landing.recommendedOffers : ""} ${grid ? landing.currentOffers : ""}`} data-home-offers-state="live">
      {showWatchlist && watchlist.message && <p role="status">{watchlist.message}</p>}
      <ul className={landing.carousel} aria-label={ariaLabel}>
        {slice.map((offer, index) => {
          const sponsored = isExplicitSponsoredOffer(offer);
          const branding = getRetailerBranding(String(offer.store_id ?? "").trim().toLowerCase());
          const brandStyle = { "--retailer-color": branding.color } as CSSProperties;
          const card = cardForOfferFromServerMap(
            offer,
            index,
            statusDateYmd,
            productCardsByOfferId,
          );
          const href = card.detailPath;
          const flyer = href?.startsWith("/letaky/");
          if (!href) return null;
          const packaging = flyer && typeof offer.verifiedPack === "string" && offer.verifiedPack.trim() ? offer.verifiedPack : formatOfferPackaging(offer);
          const validity = validityLine(card);
          const waitDays = daysUntilValidFrom(offer);
          const promoLabel =
            card.promoBadge ??
            (card.status === "wait" && waitDays != null
              ? waitDays === 1
                ? "Za 1 den"
                : `Za ${waitDays} dní`
              : null);
          const publicPrice = resolveOfferPrice(
            offer,
            "shopping",
            statusDateYmd,
          );
          const mainPrice = publicPrice.effectivePrice ?? card.currentPrice;
          const recomputedUnitPrice = comparableUnitPriceForPrice(
            offer,
            mainPrice,
          );
          const displayedUnitPrice =
            recomputedUnitPrice.value != null &&
            recomputedUnitPrice.unitLabel != null
              ? recomputedUnitPrice
              : {
                  value: card.unitPriceValue,
                  unitLabel: card.unitPriceUnit,
                };
          const referencePrice = publicPrice.referencePrice;
          const savings =
            referencePrice != null && referencePrice > mainPrice
              ? Math.round((referencePrice - mainPrice) * 100) / 100
              : null;
          const savingsPercent =
            savings != null && referencePrice != null
              ? Math.round((savings / referencePrice) * 100)
              : null;
          const loyaltyPrice = card.hasLoyaltyCard
            ? parsePrice(offer.price_with_loyalty_card)
            : null;
          const showLoyaltyPrice =
            loyaltyPrice != null && Math.abs(loyaltyPrice - mainPrice) > 0.009;

          return (
            <li
              key={`${String(offer.id)}-${index}`}
              className={`${landing.card} ${landing.completeCard} ${productStyles.retailerCard} ${sponsored ? productStyles.sponsoredCard : ""}`}
              style={brandStyle}
              data-sponsored={sponsored ? "true" : undefined}
              data-testid="homepage-offer-card"
              data-offer-id={String(offer.id)}
            >
              <div className={landing.completeCardHeader}>
                <p className={landing.cardStore}>{storeLine(offer, card)}</p>
                {savingsPercent != null && savingsPercent > 0 ? (
                  <span className={landing.completeCardDiscount}>−{savingsPercent} %</span>
                ) : null}
              </div>
              <div className={landing.cardImageWrap}>
                {sponsored ? <span className={productStyles.sponsoredBadge}>{variant === "recommended" ? "★ " : ""}{SPONSORED_DISCLOSURE_LABEL}</span> : null}
                {showImageDebug && card.imageUrl ? (
                  <span className={landing.cardImageDebug}>Má obrázek</span>
                ) : null}
                <OfferCardImageWithFallback
                  primary={card.imageConfidence === "product_type" ? null : card.imageUrl}
                  fallback={card.imageConfidence === "product_type" ? card.imageUrl ?? card.imageFallbackUrl : card.imageFallbackUrl}
                  lastResort={offerCategoryIllustration(offer)}
                  alt={card.name}
                  className={landing.cardImage}
                  width={320}
                  height={240}
                  loading="lazy"
                  illustrativeLabel="Ilustrační foto"
                  placeholder={
                    <div className={landing.cardImagePlaceholder}>
                      <span aria-hidden="true">📷</span>
                      <span>Bez obrázku</span>
                    </div>
                  }
                />
              </div>
              <div className={landing.cardBody}>
                <h3 className={landing.cardTitle}>{card.name}</h3>
                {packaging ? (
                  <p
                    className={landing.cardPackaging}
                    data-testid="homepage-offer-packaging"
                  >
                    {packaging}
                  </p>
                ) : flyer && typeof offer.verifiedPack === "string" && offer.verifiedPack.trim() ? (
                  <p className={landing.cardPackaging}>{offer.verifiedPack}</p>
                ) : <p className={landing.cardPackaging}>Balení neuvedeno</p>}
                {promoLabel ? (
                  <span className={landing.cardPromo}>{promoLabel}</span>
                ) : null}

                <div className={landing.cardPriceBlock}>
                  <div className={landing.cardPriceAndStore}>
                    <p className={landing.cardPrice}>{formatKc(mainPrice)}</p>
                  </div>
                  {referencePrice != null ? (
                    <p className={landing.cardReferencePrice}>
                      Běžně <s>{formatKc(referencePrice)}</s>
                    </p>
                  ) : null}
                  {savings != null && savingsPercent != null ? (
                    <p className={landing.cardSavings}>
                      Ušetříte {formatSavingsKc(savings)} ({savingsPercent} %)
                    </p>
                  ) : null}
                  {displayedUnitPrice.value != null &&
                  displayedUnitPrice.unitLabel ? (
                    <p className={landing.cardUnitPrice}>
                      {formatKc(displayedUnitPrice.value)} /{" "}
                      {formatUnitPriceUnit(displayedUnitPrice.unitLabel)}
                    </p>
                  ) : null}
                  {showLoyaltyPrice ? (
                    <p className={landing.cardLoyaltyPrice}>
                      Klubová cena {formatKc(loyaltyPrice)}
                    </p>
                  ) : null}
                </div>

                {validity ? (
                  <p className={landing.cardValidity}>{validity}</p>
                ) : null}
                {flyer && card.recommendationReason ? (
                  <p className={landing.cardRecommendation}>{card.recommendationReason}</p>
                ) : null}

              </div>
              <div className={landing.cardShoppingAction}>
                {!flyer && <OfferShoppingActions
                  offer={offer}
                  layout="card"
                  labelAdd="+ Přidat do seznamu"
                  labelInList="V seznamu"
                />}
                <Link href={href} prefetch={false} className={landing.cardDetailCta} aria-label={`${flyer ? "Otevřít v letáku" : "Porovnat obchody"}: ${card.name}`}>{flyer ? "Otevřít v letáku" : "Porovnat obchody"}</Link>
                {!flyer && showWatchlist && (
                  <button type="button" className={landing.cardDetailCta} aria-pressed={watchlist.has(String(offer.id))} disabled={!watchlist.ready || watchlist.pending === String(offer.id)} onClick={() => void watchlist.toggle(String(offer.id))}>
                    {watchlist.has(String(offer.id)) ? "Ve sledovaných" : "Sledovat nabídku"}
                  </button>
                )}
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
