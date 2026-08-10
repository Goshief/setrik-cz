"use client";

import Link from "next/link";
import type { OfferRow } from "@/lib/offerDisplay";
import { isDbTrue } from "@/lib/offerDisplay";
import { parsePrice } from "@/lib/parsePrice";
import { mapOfferRowToProductCard } from "@/lib/mapOfferToProductCard";
import type { ProductCardData } from "@/components/prehled/types";
import { formatOfferHeadingSubtitle } from "@/lib/offerSlug";
import { savingsVersusReferenceKc } from "@/lib/shoppingListOfferBestPrice";
import {
  buildEsterkaSaysBullets,
  daysUntilValidFrom,
  historyLinesFromOffer,
  premiumQuoteForOffer,
} from "@/lib/nabidkaDetailHelpers";
import { OfferCardImageWithFallback } from "@/components/OfferCardImageWithFallback";
import { OfferShoppingActions } from "@/components/shopping/OfferShoppingActions";
import { LegalNotice } from "@/components/LegalNotice";
import { NABIDKA_DETAIL_PAGE } from "./homeCopy";
import styles from "./hledaniPage.module.css";

function formatKc(n: number): string {
  return (
    new Intl.NumberFormat("cs-CZ", {
      minimumFractionDigits: 0,
      maximumFractionDigits: 2,
    }).format(n) + " Kč"
  );
}

type Props = {
  offer: OfferRow;
  statusDateYmd: string;
  closeHref: string;
  /** Předpočítáno na serveru (obrázky z enrich). */
  productCard?: ProductCardData | null;
};

export function HledaniDetailDrawer({
  offer,
  statusDateYmd,
  closeHref,
  productCard,
}: Props) {
  const card =
    productCard ?? mapOfferRowToProductCard(offer, 0, statusDateYmd);
  const title = formatOfferHeadingSubtitle(offer);
  const shelf = parsePrice(offer.price_total);
  const loyalty = parsePrice(offer.price_with_loyalty_card);
  const savings = savingsVersusReferenceKc(offer);
  const waitDays = daysUntilValidFrom(offer);
  const history = historyLinesFromOffer(offer, card);
  const esterkaBullets = buildEsterkaSaysBullets(offer, card);
  const premiumQuote = premiumQuoteForOffer(offer);

  const locality =
    typeof (offer as Record<string, unknown>).location_label === "string" &&
    String((offer as Record<string, unknown>).location_label).trim() !== ""
      ? String((offer as Record<string, unknown>).location_label).trim()
      : "Není uvedena v datech";

  const validity =
    card.validFrom && card.validUntil
      ? `${card.validFrom} – ${card.validUntil}`
      : card.validUntil
        ? `do ${card.validUntil}`
        : card.validFrom
          ? `od ${card.validFrom}`
          : "Není doplněno v datech";

  return (
    <aside className={styles.detailOverlay} role="dialog" aria-modal="true" aria-labelledby="hledani-detail-title">
      <Link href={closeHref} className={styles.detailBackdrop} aria-label="Zavřít detail nabídky" />
      <div className={styles.detailDrawer}>
        <div className={styles.detailDrawerTop}>
          <p className={styles.detailEyebrow}>Detail v rámci Hledání</p>
          <Link href={closeHref} className={styles.detailCloseBtn}>
            Zavřít
          </Link>
        </div>

        <div className={styles.detailProductImageWrap}>
          <OfferCardImageWithFallback
            primary={card.imageUrl}
            fallback={card.imageFallbackUrl}
            alt={title}
            className={styles.detailProductImage}
            loading="eager"
            decoding="async"
            placeholder={
              <div
                className={styles.detailProductImagePlaceholder}
                aria-hidden="true"
              >
                🖼
              </div>
            }
          />
        </div>

        <h2 id="hledani-detail-title" className={styles.detailTitle}>{title}</h2>
        <p className={styles.detailMeta}>
          <strong>{card.store}</strong> · {locality}
        </p>
        <p className={styles.detailMeta}>Platnost: {validity}</p>

        <section className={styles.detailKpi}>
          <p className={styles.detailKpiMain}>
            {savings > 0
              ? NABIDKA_DETAIL_PAGE.decisionSaveLine(formatKc(savings))
              : NABIDKA_DETAIL_PAGE.decisionNoSavingsLine}
          </p>
          <p className={styles.detailKpiSub}>
            {card.status === "wait" && waitDays != null
              ? NABIDKA_DETAIL_PAGE.decisionWaitLine(waitDays)
              : NABIDKA_DETAIL_PAGE.decisionLegalMicro}
          </p>
        </section>

        <section className={styles.detailPriceGrid}>
          <div className={styles.detailPriceCell}>
            <span>Dnes</span>
            <strong>{shelf != null ? formatKc(shelf) : "—"}</strong>
          </div>
          <div className={styles.detailPriceCell}>
            <span>S kartou</span>
            <strong>
              {isDbTrue(offer.has_loyalty_card_price) && loyalty != null
                ? formatKc(loyalty)
                : "—"}
            </strong>
          </div>
        </section>

        <OfferShoppingActions offer={offer} layout="card" />

        <section className={styles.detailBlock}>
          <h3>Esterka doporučuje</h3>
          <ul>
            {esterkaBullets.map((b) => (
              <li key={b}>{b}</li>
            ))}
          </ul>
          <Link href="/zrnka" className={styles.detailPremiumBtn}>
            🔒 Aktivovat Premium asistenta
          </Link>
        </section>

        <section className={styles.detailBlock}>
          <h3>Historie cen</h3>
          <p>Běžně: {history.usual ?? NABIDKA_DETAIL_PAGE.historyMissing}</p>
          <p>Typicky: {history.typicalRange ?? NABIDKA_DETAIL_PAGE.historyMissing}</p>
          <p>Opakování: {history.repeats ?? NABIDKA_DETAIL_PAGE.historyMissing}</p>
        </section>

        <section className={styles.detailBlock}>
          <h3>Podmínky akce</h3>
          <p>
            {isDbTrue(offer.has_loyalty_card_price)
              ? NABIDKA_DETAIL_PAGE.conditionsCardLine
              : "V datech není uvedena podmínka karty u této položky."}
          </p>
          <p>{NABIDKA_DETAIL_PAGE.conditionsStoreLine}</p>
        </section>

        <section className={styles.detailBlock}>
          <h3>{NABIDKA_DETAIL_PAGE.premiumCardTitle}</h3>
          <p>{premiumQuote}</p>
          <Link href="/zrnka" className={styles.detailPremiumBtn}>
            {NABIDKA_DETAIL_PAGE.premiumCta}
          </Link>
        </section>

        <p className={styles.detailDisclaimer}>
          {NABIDKA_DETAIL_PAGE.disclaimerDetail}
        </p>
        <LegalNotice className={styles.detailLegal} />
      </div>
    </aside>
  );
}
