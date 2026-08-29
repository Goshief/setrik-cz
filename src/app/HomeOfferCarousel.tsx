"use client";

import Link from "next/link";
import { OfferCardImageWithFallback } from "@/components/OfferCardImageWithFallback";
import { OfferShoppingActions } from "@/components/shopping/OfferShoppingActions";
import type { OfferRow } from "@/lib/offerDisplay";
import { cardForOfferFromServerMap } from "@/lib/mapOfferToProductCard";
import type { ProductCardData } from "@/components/prehled/types";
import { resolveOfferPrice } from "@/domain/offers/priceModel";
import { parsePrice } from "@/lib/parsePrice";
import { formatOfferPackaging } from "@/lib/offerPackaging";
import { comparableUnitPriceForPrice } from "@/lib/comparableUnitPrice";
import { HOME_FALLBACK_PRODUCTS, fallbackSearchHref } from "./homeFallbackProducts";
import landing from "./homeLanding.module.css";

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
}: Props) {
  const slice = offers.slice(0, Math.max(0, maxCards));

  if (slice.length === 0) {
    const fallbackProducts = HOME_FALLBACK_PRODUCTS.slice(0, Math.max(0, maxCards));
    return (
      <div className={landing.carouselWrap} data-home-offers-state="fallback">
        <ul className={landing.carousel} aria-label={ariaLabel}>
          {fallbackProducts.map((product) => (
            <li
              key={`home-offer-fallback-${product.query}`}
              className={`${landing.card} ${landing.fallbackCard}`}
              data-testid="homepage-fallback-product-card"
            >
              <div className={landing.cardImageWrap}>
                <img
                  src={product.image}
                  alt={product.name}
                  className={landing.cardImage}
                  loading="lazy"
                />
              </div>
              <div className={landing.cardBody}>
                <p className={landing.cardStore}>{product.category}</p>
                <h3 className={landing.cardTitle}>{product.name}</h3>
                <p className={landing.cardRecommendation}>
                  Vyberte produkt a zobrazte právě dostupné letákové nabídky.
                </p>
                <Link href={fallbackSearchHref(product)} className={landing.cardDetailCta}>
                  Najít nabídky
                </Link>
              </div>
            </li>
          ))}
        </ul>
      </div>
    );
  }

  return (
    <div className={landing.carouselWrap} data-home-offers-state="live">
      <ul className={landing.carousel} aria-label={ariaLabel}>
        {slice.map((offer, index) => {
          const card = cardForOfferFromServerMap(
            offer,
            index,
            statusDateYmd,
            productCardsByOfferId,
          );
          const href = card.detailPath;
          if (!href) return null;
          const packaging = formatOfferPackaging(offer);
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
              className={landing.card}
              data-testid="homepage-offer-card"
              data-offer-id={String(offer.id)}
            >
              <div className={landing.cardImageWrap}>
                {showImageDebug && card.imageUrl ? (
                  <span className={landing.cardImageDebug}>Má obrázek</span>
                ) : null}
                <OfferCardImageWithFallback
                  primary={card.imageUrl}
                  fallback={card.imageFallbackUrl}
                  alt={card.name}
                  className={landing.cardImage}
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
                <p className={landing.cardStore}>{storeLine(offer, card)}</p>
                <h3 className={landing.cardTitle}>{card.name}</h3>
                {packaging ? (
                  <p
                    className={landing.cardPackaging}
                    data-testid="homepage-offer-packaging"
                  >
                    {packaging}
                  </p>
                ) : null}
                {validity ? (
                  <p className={landing.cardValidity}>{validity}</p>
                ) : null}
                {promoLabel ? (
                  <span className={landing.cardPromo}>{promoLabel}</span>
                ) : null}

                <div className={landing.cardPriceBlock}>
                  <p className={landing.cardPrice}>{formatKc(mainPrice)}</p>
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

                {card.recommendationReason ? (
                  <p className={landing.cardRecommendation}>
                    {card.recommendationReason}
                  </p>
                ) : null}

                <Link href={href} className={landing.cardDetailCta}>
                  Zobrazit akci
                </Link>
              </div>
              <div className={landing.cardShoppingAction}>
                <OfferShoppingActions
                  offer={offer}
                  layout="card"
                  labelAdd="Přidat"
                  labelInList="V seznamu"
                />
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
