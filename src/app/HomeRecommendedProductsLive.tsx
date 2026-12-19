"use client";

import Link from "next/link";
import { useMemo, type CSSProperties } from "react";
import { getRetailerBranding } from "@/lib/retailerBranding";
import { isExplicitSponsoredOffer } from "@/lib/publicOfferApi";
import { SPONSORED_DISCLOSURE_LABEL } from "@/lib/homepage/sponsored/sponsoredDisclosure";
import type { OfferRow } from "@/lib/offerDisplay";
import { buildOfferSlug } from "@/lib/offerSlug";
import { OfferCardImageWithFallback } from "@/components/OfferCardImageWithFallback";
import { offerCategoryIllustration } from "@/lib/offerCategoryIllustration";
import styles from "./HomeCenitoBlocks.module.css";
import landing from "./homeLanding.module.css";

type Layout = "grid" | "carousel";

type Props = {
  initialOffers: OfferRow[];
  layout?: Layout;
  maxCards?: number;
  /** True when the offers database could not be queried. Empty success is false. */
  unavailable?: boolean;
  loading?: boolean;
};

function storeName(offer: OfferRow): string {
  const record = offer as unknown as Record<string, unknown>;
  return String(record.store_name ?? record.store ?? offer.store_id ?? "Akční nabídka");
}

function uniqueProducts(rows: OfferRow[], limit: number): OfferRow[] {
  const seen = new Set<string>();
  const result: OfferRow[] = [];

  for (const offer of rows) {
    const record = offer as unknown as Record<string, unknown>;
    const key = String(
      record.normalized_name ?? record.extracted_name ?? record.approved_image_key ?? offer.id,
    )
      .trim()
      .toLocaleLowerCase("cs-CZ");
    if (!key || seen.has(key)) continue;
    seen.add(key);
    result.push(offer);
    if (result.length >= limit) break;
  }

  return result;
}

function imageForOffer(offer: OfferRow): { primary: string | null; fallback: string | null } {
  // Never promote an unapproved image_url or candidate_image_url to an exact photo.
  const record = offer as Record<string, unknown>;
  return {
    primary: typeof record.card_image_url === "string" ? record.card_image_url : null,
    fallback: typeof record.card_image_fallback_url === "string" ? record.card_image_fallback_url : null,
  };
}

function productName(offer: OfferRow): string {
  const record = offer as unknown as Record<string, unknown>;
  return String(record.product_name ?? record.name ?? record.extracted_name ?? record.normalized_name ?? "Produkt");
}

function productPrice(offer: OfferRow): string {
  const record = offer as unknown as Record<string, unknown>;
  const rawPrice = record.price_after_sale ?? record.price_total;
  return rawPrice == null ? "" : `${String(rawPrice).replace(".", ",")} Kč`;
}

export function HomeRecommendedProductsLive({
  initialOffers,
  layout = "grid",
  maxCards = layout === "carousel" ? 12 : 6,
  unavailable = false,
  loading = false,
}: Props) {
  const offers = useMemo(
    () => uniqueProducts(initialOffers, maxCards),
    [initialOffers, maxCards],
  );

  if (offers.length === 0) {
    const state = loading ? "loading" : unavailable ? "backend-unavailable" : "empty";
    const text = loading
      ? null
      : unavailable
        ? "Aktuální produkty jsou dočasně nedostupné."
        : "V databázi teď nejsou žádné aktuální letákové nabídky.";

    if (layout === "carousel") {
      return (
        <div className={landing.carouselWrap} data-home-offers-state={state}>
          {text && <p role="status">{text}</p>}
        </div>
      );
    }

    return (
      <div className={styles.productGrid} data-home-recommended-state={state}>
        {text && <p role="status">{text}</p>}
      </div>
    );
  }

  if (layout === "carousel") {
    return (
      <div className={landing.carouselWrap} data-home-offers-state="server-products">
        <ul className={landing.carousel} aria-label="Produkty z databáze">
          {offers.map((offer, index) => {
            const name = productName(offer);
            const image = imageForOffer(offer);
            const price = productPrice(offer);
            const sponsored = isExplicitSponsoredOffer(offer);
            const branding = getRetailerBranding(String(offer.store_id ?? "").trim().toLowerCase());
            const brandStyle = { "--retailer-color": branding.color } as CSSProperties;
            return (
              <li key={`${String(offer.id)}-server-product-${index}`} className={`${landing.card} ${styles.retailerCard} ${sponsored ? styles.sponsoredCard : ""}`} style={brandStyle} data-sponsored={sponsored ? "true" : undefined} data-testid="homepage-server-product-card">
                <div className={landing.cardImageWrap}>
                  {sponsored ? <span className={styles.sponsoredBadge}>{SPONSORED_DISCLOSURE_LABEL}</span> : null}
                  <OfferCardImageWithFallback primary={image.primary} fallback={image.fallback} lastResort={offerCategoryIllustration(offer)} alt={name} className={landing.cardImage} loading="lazy" illustrativeLabel="Ilustrační foto" placeholder={<div className={landing.cardImagePlaceholder}>Bez obrázku</div>} />
                </div>
                <div className={landing.cardBody}>
                  <p className={landing.cardStore}>{storeName(offer)}</p>
                  <h3 className={landing.cardTitle}>{name}</h3>
                  {price ? <p className={landing.cardPrice}>{price}</p> : null}
                  <Link href={`/nabidky/${buildOfferSlug(offer)}`} className={landing.cardDetailCta}>
                    Zobrazit produkt
                  </Link>
                </div>
              </li>
            );
          })}
        </ul>
      </div>
    );
  }

  return (
    <div className={styles.productGrid} data-home-recommended-state="server-products">
      {offers.map((offer, index) => {
        const image = imageForOffer(offer);
        const name = productName(offer);
        const price = productPrice(offer);
        const sponsored = isExplicitSponsoredOffer(offer);
        const branding = getRetailerBranding(String(offer.store_id ?? "").trim().toLowerCase());
        const brandStyle = { "--retailer-color": branding.color } as CSSProperties;

        return (
          <Link key={`${String(offer.id)}-recommended-server-${index}`} href={`/nabidky/${buildOfferSlug(offer)}`} className={`${styles.productCard} ${styles.retailerCard} ${sponsored ? styles.sponsoredCard : ""}`} style={brandStyle} data-sponsored={sponsored ? "true" : undefined}>
            <div className={styles.productVisual}>
              {sponsored ? <span className={styles.sponsoredBadge}>{SPONSORED_DISCLOSURE_LABEL}</span> : null}
              <OfferCardImageWithFallback primary={image.primary} fallback={image.fallback} lastResort={offerCategoryIllustration(offer)} alt={name} className={styles.productImage} loading="lazy" illustrativeLabel="Ilustrační foto" placeholder={<span className={styles.productFallback}>Bez obrázku</span>} />
            </div>
            <strong>{name}</strong>
            <span>{storeName(offer)}</span>
            {price ? <b>{price}</b> : null}
          </Link>
        );
      })}
    </div>
  );
}
