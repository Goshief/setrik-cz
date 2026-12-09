"use client";

import { useCallback, useState } from "react";
import Link from "next/link";
import { OfferShoppingActions } from "@/components/shopping/OfferShoppingActions";
import { OfferCardImageWithFallback } from "@/components/OfferCardImageWithFallback";
import type { OfferRow } from "@/lib/offerDisplay";
import { formatPrice } from "@/lib/offerDisplay";
import { cardForOfferFromServerMap } from "@/lib/mapOfferToProductCard";
import { savingsVersusReferenceKc } from "@/lib/shoppingListOfferBestPrice";
import { formatOfferHeadingSubtitle } from "@/lib/offerSlug";
import type { ProductCardData } from "@/components/prehled/types";
import { offerCardMapKey } from "@/lib/offerId";
import { useShoppingList } from "@/hooks/useShoppingList";
import { useWatchlist } from "@/components/prehled/useWatchlist";
import {
  HLEDANI_ESTERKA,
  HLEDANI_RESULTS_CARDS,
  HLEDANI_STICKY_CTA,
} from "./homeCopy";
import styles from "./hledaniResults.module.css";

type Props = {
  offers: OfferRow[];
  statusDateYmd: string;
  detailBaseHref?: string;
  productCardsByOfferId?: Record<string, ProductCardData>;
};

function formatKcWhole(n: number): string {
  return `${formatPrice(n)} Kč`;
}

function statusClass(status: ProductCardData["status"]): string {
  switch (status) {
    case "buy":
      return styles.statusBuy;
    case "wait":
      return styles.statusWait;
    default:
      return styles.statusNotWorth;
  }
}

function statusEmojiLabel(status: ProductCardData["status"]): {
  emoji: string;
  label: string;
} {
  const c = HLEDANI_RESULTS_CARDS;
  switch (status) {
    case "buy":
      return c.statusBuy;
    case "wait":
      return c.statusWait;
    default:
      return c.statusNotWorth;
  }
}

function hintForStatus(status: ProductCardData["status"]): string {
  const c = HLEDANI_RESULTS_CARDS;
  switch (status) {
    case "buy":
      return c.hintBuy;
    case "wait":
      return c.hintWait;
    default:
      return c.hintNotWorth;
  }
}

function storeLocalityLine(offer: OfferRow, card: ProductCardData): string {
  const raw = offer as Record<string, unknown>;
  const loc =
    typeof raw.location_label === "string" && raw.location_label.trim() !== ""
      ? raw.location_label.trim()
      : null;
  const store = card.store;
  if (loc) return `${store} · ${loc}`;
  return store;
}

const INSERT_AFTER_EVERY = 4;

export function HledaniOfferCards({
  offers,
  statusDateYmd,
  detailBaseHref = "/hledani",
  productCardsByOfferId,
}: Props) {
  const { addProductFromOffer } = useShoppingList();
  const { toggle, has } = useWatchlist();
  const [selected, setSelected] = useState<Set<string>>(() => new Set());

  const toggleSelected = useCallback((offer: OfferRow) => {
    const k = offerCardMapKey(offer);
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(k)) next.delete(k);
      else next.add(k);
      return next;
    });
  }, []);

  const selectedCount = selected.size;
  const disabledBulk = selectedCount === 0;

  const addSelectedToList = useCallback(() => {
    for (const offer of offers) {
      if (!selected.has(offerCardMapKey(offer))) continue;
      addProductFromOffer(offer);
    }
    setSelected(new Set());
  }, [addProductFromOffer, offers, selected]);

  const watchSelected = useCallback(() => {
    for (const offer of offers) {
      if (!selected.has(offerCardMapKey(offer))) continue;
      const pid = String(offer.id);
      if (!has(pid)) toggle(pid);
    }
  }, [has, offers, selected, toggle]);

  const hasSticky = offers.length > 0;

  return (
    <div className={hasSticky ? styles.cardsWithStickyWrap : undefined}>
      <ul className={styles.cardList}>
        {offers.flatMap((offer, index) => {
          const card = cardForOfferFromServerMap(
            offer,
            index,
            statusDateYmd,
            productCardsByOfferId,
          );
          const href = card.detailSlug
            ? `${detailBaseHref}${detailBaseHref.includes("?") ? "&" : "?"}nabidka=${encodeURIComponent(card.detailSlug)}`
            : card.detailPath;
          if (!href) return [];
          const savings = savingsVersusReferenceKc(offer);
          const heading = formatOfferHeadingSubtitle(offer);
          const { emoji, label } = statusEmojiLabel(card.status);
          const stClass = statusClass(card.status);
          const k = offerCardMapKey(offer);

          const mainLine =
            savings > 0
              ? `${HLEDANI_RESULTS_CARDS.mainDiffPrefix} ${formatKcWhole(savings)}`
              : HLEDANI_RESULTS_CARDS.mainDiffNone;

          const cardLi = (
            <li key={`${String(offer.id)}-${index}`} className={styles.cardItem}>
              <div className={styles.cardItemRow}>
                <label className={styles.cardCheckboxLabel}>
                  <input
                    type="checkbox"
                    className={styles.cardCheckbox}
                    checked={selected.has(k)}
                    onChange={() => toggleSelected(offer)}
                    aria-label="Vybrat tuto nabídku pro hromadnou akci"
                  />
                </label>
                <div className={styles.cardThumbWrap} aria-hidden="true">
                  <OfferCardImageWithFallback
                    primary={card.imageUrl}
                    fallback={card.imageFallbackUrl}
                    alt=""
                    className={styles.cardThumb}
                    loading="lazy"
                    placeholder={
                      <div className={styles.cardThumbPlaceholder}>🖼</div>
                    }
                  />
                </div>
                <div className={styles.cardLink}>
                  <h3 className={styles.cardTitle}>{heading}</h3>
                  <p
                    className={
                      savings > 0
                        ? styles.cardMainDiff
                        : styles.cardMainDiffMuted
                    }
                  >
                    {mainLine}
                  </p>
                  <p className={`${styles.cardStatus} ${stClass}`}>
                    {emoji} {label}
                  </p>
                  <p className={styles.cardHint}>{hintForStatus(card.status)}</p>
                  <div className={styles.cardPriceAndStore}>
                    <strong>{formatPrice(card.currentPrice)} Kč</strong>
                    <span>{storeLocalityLine(offer, card)}</span>
                  </div>
                  <p className={styles.cardMicro}>
                    {HLEDANI_RESULTS_CARDS.cardMicro}
                  </p>
                  <div className={styles.cardActions}>
                    <OfferShoppingActions offer={offer} labelAdd="Přidat" labelInList="V seznamu" />
                    <Link href={href} className={styles.cardCompare}>Porovnat obchody</Link>
                  </div>
                </div>
              </div>
            </li>
          );

          const showInsert =
            (index + 1) % INSERT_AFTER_EVERY === 0 && index < offers.length - 1;

          if (!showInsert) {
            return [cardLi];
          }

          return [
            cardLi,
            <li
              key={`esterka-between-${index}`}
              className={styles.cardListEsterka}
            >
              <div className={styles.esterkaBetween} role="note">
                <p className={styles.esterkaBetweenHead}>
                  <span aria-hidden="true">🤖 </span>
                  {HLEDANI_ESTERKA.betweenLead}:
                </p>
                <p className={styles.esterkaBetweenQuote}>
                  {HLEDANI_ESTERKA.betweenQuote}
                </p>
                <p className={styles.esterkaBetweenMicro}>
                  {HLEDANI_ESTERKA.betweenMicro}
                </p>
              </div>
            </li>,
          ];
        })}
      </ul>

      {hasSticky ? (
        <div
          className={styles.stickyCtaBar}
          role="region"
          aria-label="Akce s vybranými nabídkami"
        >
          <div className={styles.stickyCtaInner}>
            <p className={styles.stickyCtaHint}>
              {disabledBulk ? HLEDANI_STICKY_CTA.hint : null}
            </p>
            <div className={styles.stickyCtaButtons}>
              <button
                type="button"
                className={styles.stickyCtaPrimary}
                disabled={disabledBulk}
                onClick={addSelectedToList}
              >
                {HLEDANI_STICKY_CTA.addSelected}
              </button>
              <button
                type="button"
                className={styles.stickyCtaSecondary}
                disabled={disabledBulk}
                onClick={watchSelected}
              >
                {HLEDANI_STICKY_CTA.watch}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
