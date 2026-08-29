import Link from "next/link";
import { OfferCardImageWithFallback } from "@/components/OfferCardImageWithFallback";
import type { ProductCardData } from "./types";
import styles from "./ProductCard.module.css";

type Props = ProductCardData;
const priceFormatter = new Intl.NumberFormat("cs-CZ", {
  minimumFractionDigits: 0,
  maximumFractionDigits: 2,
});

function formatKc(value: number): string {
  return `${priceFormatter.format(value)} Kč`;
}

export function ProductCard({
  id,
  store,
  name,
  imageUrl,
  imageFallbackUrl,
  originalPrice,
  currentPrice,
  hasSale,
  hasLoyaltyCard,
  loyaltyPrice,
  showLoyaltyLine,
  promoBadge,
  reviewStatus,
  sourceTable,
  unitPriceValue,
  unitPriceUnit,
  validFrom,
  validUntil,
  detailPath,
}: Props) {
  const hasValidPrices =
    Number.isFinite(currentPrice) &&
    Number.isFinite(originalPrice) &&
    currentPrice >= 0 &&
    originalPrice >= 0;
  const canShowSale = hasValidPrices && hasSale && originalPrice > currentPrice;
  const isLoyaltyOffer =
    Boolean(hasLoyaltyCard) &&
    (showLoyaltyLine === true || (loyaltyPrice != null && currentPrice === loyaltyPrice));
  const hasUnitPrice =
    unitPriceValue != null &&
    Number.isFinite(unitPriceValue) &&
    unitPriceUnit != null &&
    unitPriceUnit.trim() !== "";
  const detailHref = detailPath ?? `/nabidka/${encodeURIComponent(String(id))}`;
  const offerBadge = isLoyaltyOffer
    ? "S věrnostní kartou"
    : hasSale
      ? "Akce"
      : (promoBadge ?? "Nabídka");
  const loyaltyBadgeText = "S věrnostní kartou";
  const statusTone = resolveCardStatusTone({ reviewStatus, sourceTable });
  const statusLabel =
    statusTone === "rejected"
      ? "Zamítnuto"
      : statusTone === "quarantine"
        ? "Karanténa"
        : "Schváleno";
  const validityLabel =
    validFrom && validUntil
      ? `Platí ${validFrom} - ${validUntil}`
      : validUntil
        ? `Platí do ${validUntil}`
        : validFrom
          ? `Platí od ${validFrom}`
          : "Platnost není uvedena";

  return (
    <article
      className={`${styles.card} ${styles[`tone_${statusTone}`]}`}
      data-offer-id={String(id)}
      data-placement="product_card"
    >
      <div className={styles.imageWrap}>
        <OfferCardImageWithFallback
          primary={imageUrl}
          fallback={imageFallbackUrl}
          alt={name}
          className={styles.image}
          loading="lazy"
          illustrativeLabel="Ilustrační foto"
          placeholder={
            <div className={styles.imagePlaceholder} aria-hidden="true">
              <span className={styles.imagePlaceholderIcon}>🖼</span>
              <span>Bez obrázku</span>
            </div>
          }
        />
      </div>

      <div className={styles.content}>
        <p className={styles.store}>{store}</p>
        <h3 className={styles.name} title={name}>{name}</h3>

        <p className={styles.mainPrice}>{formatKc(currentPrice)}</p>

        <div className={styles.badges}>
          <span className={styles.badgeState}>{statusLabel}</span>
          <span className={isLoyaltyOffer ? styles.badgeLoyalty : styles.badgePromo}>
            {isLoyaltyOffer ? loyaltyBadgeText : offerBadge}
          </span>
        </div>

        {canShowSale ? (
          <p className={styles.strike}>{formatKc(originalPrice)}</p>
        ) : (
          <p className={styles.strikeMuted}>Běžná cena není uvedena</p>
        )}

        <p className={styles.unitPrice}>
          {hasUnitPrice ? `${formatKc(unitPriceValue!)} / ${unitPriceUnit}` : "Jednotková cena není uvedena"}
        </p>
        <p className={styles.validity}>{validityLabel}</p>

        <Link href={detailHref} className={styles.detailBtn} aria-label={`Detail nabídky ${id}`}>
          Detail
        </Link>
      </div>
    </article>
  );
}

function resolveCardStatusTone({
  reviewStatus,
  sourceTable,
}: {
  reviewStatus?: string | null;
  sourceTable?: string | null;
}): "committed" | "quarantine" | "rejected" {
  const rs = (reviewStatus ?? "").toLowerCase();
  const st = (sourceTable ?? "").toLowerCase();

  if (
    rs.includes("rejected") ||
    rs.includes("invalid") ||
    rs.includes("failed") ||
    rs.includes("error")
  ) {
    return "rejected";
  }
  if (st.includes("offers_quarantine") || rs.includes("quarantine")) {
    return "quarantine";
  }
  return "committed";
}
