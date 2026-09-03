"use client";

import Link from "next/link";
import { useMemo } from "react";
import type { OfferRow } from "@/lib/offerDisplay";
import { buildOfferSlug } from "@/lib/offerSlug";
import { getProductTypeImageUrl } from "@/lib/product-types";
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

function imageForOffer(offer: OfferRow): string {
  const record = offer as unknown as Record<string, unknown>;
  const approvedKey = typeof record.approved_image_key === "string" ? record.approved_image_key : "";
  const approved = getProductTypeImageUrl(approvedKey);
  if (approved) return approved;
  if (typeof record.image_url === "string" && record.image_url.trim()) return record.image_url;
  if (typeof record.candidate_image_url === "string" && record.candidate_image_url.trim()) {
    return record.candidate_image_url;
  }
  return "";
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
      ? "Načítáme nabídky…"
      : unavailable
        ? "Aktuální produkty jsou dočasně nedostupné."
        : "V databázi teď nejsou žádné aktuální letákové nabídky.";

    if (layout === "carousel") {
      return (
        <div className={landing.carouselWrap} data-home-offers-state={state}>
          <p role="status">{text}</p>
        </div>
      );
    }

    return (
      <div className={styles.productGrid} data-home-recommended-state={state}>
        <p role="status">{text}</p>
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
            return (
              <li key={`${String(offer.id)}-server-product-${index}`} className={landing.card} data-testid="homepage-server-product-card">
                <div className={landing.cardImageWrap}>
                  {image ? (
                    <img src={image} alt={name} className={landing.cardImage} loading="lazy" />
                  ) : (
                    <div className={landing.cardImagePlaceholder}><span>Bez obrázku</span></div>
                  )}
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

        return (
          <Link key={`${String(offer.id)}-recommended-server-${index}`} href={`/nabidky/${buildOfferSlug(offer)}`} className={styles.productCard}>
            <div className={styles.productVisual}>
              {image ? <img src={image} alt={name} className={styles.productImage} loading="lazy" /> : <span className={styles.productFallback}>%</span>}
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
