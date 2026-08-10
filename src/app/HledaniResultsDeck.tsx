"use client";

import { useCallback, useMemo, useState } from "react";
import Link from "next/link";
import { OfferCardImageWithFallback } from "@/components/OfferCardImageWithFallback";
import type { OfferRow } from "@/lib/offerDisplay";
import { formatPrice, isDbTrue } from "@/lib/offerDisplay";
import { cardForOfferFromServerMap } from "@/lib/mapOfferToProductCard";
import { savingsVersusReferenceKc } from "@/lib/shoppingListOfferBestPrice";
import { formatOfferHeadingSubtitle } from "@/lib/offerSlug";
import type { ProductCardData } from "@/components/prehled/types";
import { offerCardMapKey } from "@/lib/offerId";
import { useShoppingList } from "@/hooks/useShoppingList";
import { useWatchlist } from "@/components/prehled/useWatchlist";
import type { HledaniCardFilter, HledaniTimingFilter } from "@/lib/hledaniUrl";
import {
  HLEDANI_PAGE,
  HLEDANI_RESULTS_CARDS,
  HLEDANI_STICKY_CTA,
} from "./homeCopy";
import h from "./hledaniPage.module.css";
import styles from "./hledaniResults.module.css";

type Props = {
  offers: OfferRow[];
  statusDateYmd: string;
  cardFilter: HledaniCardFilter;
  timingFilter: HledaniTimingFilter;
  detailBaseHref: string;
  productCardsByOfferId?: Record<string, ProductCardData>;
};

function formatKcWhole(n: number): string {
  return `${formatPrice(n)} Kč`;
}

function storeLocalityLine(
  offer: OfferRow,
  card: ProductCardData,
): string {
  const raw = offer as Record<string, unknown>;
  const loc =
    typeof raw.location_label === "string" && raw.location_label.trim() !== ""
      ? raw.location_label.trim()
      : null;
  const store = card.store;
  if (loc) return `${store} · ${loc}`;
  return store;
}

function isSoonOffer(o: OfferRow): boolean {
  if (isDbTrue(o.is_future)) return true;
  const vf = o.valid_from;
  if (vf == null || vf === "") return false;
  const d = new Date(String(vf));
  if (Number.isNaN(d.getTime())) return false;
  const today = new Date();
  const day = (x: Date) =>
    Date.UTC(x.getFullYear(), x.getMonth(), x.getDate());
  const diff = Math.ceil((day(d) - day(today)) / 86400000);
  return diff > 0 && diff <= 7;
}

function applyFilters(
  offers: OfferRow[],
  cardFilter: HledaniCardFilter,
  timingFilter: HledaniTimingFilter,
): OfferRow[] {
  let out = offers;
  if (cardFilter === "loyalty") {
    out = out.filter((o) => isDbTrue(o.has_loyalty_card_price));
  } else if (cardFilter === "none") {
    out = out.filter((o) => !isDbTrue(o.has_loyalty_card_price));
  }
  if (timingFilter === "soon") {
    out = out.filter((o) => isSoonOffer(o));
  }
  return out;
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

export function HledaniResultsDeck({
  offers,
  statusDateYmd,
  cardFilter,
  timingFilter,
  detailBaseHref,
  productCardsByOfferId,
}: Props) {
  const working = useMemo(
    () => applyFilters(offers, cardFilter, timingFilter),
    [offers, cardFilter, timingFilter],
  );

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

  const addSelectedToList = useCallback(() => {
    for (const offer of working) {
      if (!selected.has(offerCardMapKey(offer))) continue;
      addProductFromOffer(offer);
    }
    setSelected(new Set());
  }, [addProductFromOffer, working, selected]);

  const watchSelected = useCallback(() => {
    for (const offer of working) {
      if (!selected.has(offerCardMapKey(offer))) continue;
      const pid = String(offer.id);
      if (!has(pid)) toggle(pid);
    }
  }, [has, working, selected, toggle]);

  const selectedCount = selected.size;
  const disabledBulk = selectedCount === 0;
  const hasSticky = working.length > 0;

  const { top, sponsored, partner, rest, negative } = useMemo(() => {
    if (working.length === 0) {
      return {
        top: null as OfferRow | null,
        sponsored: null as OfferRow | null,
        partner: null as OfferRow | null,
        rest: [] as OfferRow[],
        negative: null as OfferRow | null,
      };
    }
    const top = working[0] ?? null;
    const sponsored = working.length > 1 ? working[1]! : null;
    const partner = working.length > 2 ? working[2]! : null;
    let rest = working.slice(3);
    let negative: OfferRow | null = null;
    const negIdx = rest.findIndex(
      (o) =>
        cardForOfferFromServerMap(o, 0, statusDateYmd, productCardsByOfferId)
          .status === "not-worth",
    );
    if (negIdx >= 0) {
      negative = rest[negIdx]!;
      rest = rest.filter((_, i) => i !== negIdx);
    }
    return { top, sponsored, partner, rest, negative };
  }, [working, statusDateYmd, productCardsByOfferId]);

  if (working.length === 0) {
    if (offers.length === 0) return null;
    return (
      <p className={h.filterEmpty} role="status">
        Pro tento filtr nemáme v datech žádnou nabídku — zkuste jiný přepínač.
      </p>
    );
  }

  return (
    <div className={hasSticky ? h.cardsWithStickyWrap : undefined}>
      <div className={h.deck}>
        {top ? (
          <FeaturedTopCard
            offer={top}
            statusDateYmd={statusDateYmd}
            detailBaseHref={detailBaseHref}
            productCardsByOfferId={productCardsByOfferId}
          />
        ) : null}
        {sponsored ? (
          <SponsoredCard
            offer={sponsored}
            statusDateYmd={statusDateYmd}
            detailBaseHref={detailBaseHref}
            productCardsByOfferId={productCardsByOfferId}
          />
        ) : null}
        {sponsored ? (
          <div className={h.microBubble} role="note">
            <span className={h.microBubbleEmoji} aria-hidden="true">
              🤖
            </span>
            <p className={h.microBubbleText}>{HLEDANI_PAGE.microBubbleWait}</p>
          </div>
        ) : null}
        {partner ? (
          <PartnerCard
            offer={partner}
            statusDateYmd={statusDateYmd}
            onAdd={() => addProductFromOffer(partner)}
            detailBaseHref={detailBaseHref}
            productCardsByOfferId={productCardsByOfferId}
          />
        ) : null}
        {rest.length > 0 ? (
          <ul className={styles.cardList}>
            {rest.map((offer, index) => (
              <CompactRow
                key={`${String(offer.id)}-r-${index}`}
                offer={offer}
                index={index + 3}
                statusDateYmd={statusDateYmd}
                selected={selected}
                toggleSelected={toggleSelected}
                detailBaseHref={detailBaseHref}
                productCardsByOfferId={productCardsByOfferId}
              />
            ))}
          </ul>
        ) : null}
        {negative ? (
          <NegativeCard
            offer={negative}
            statusDateYmd={statusDateYmd}
            detailBaseHref={detailBaseHref}
            productCardsByOfferId={productCardsByOfferId}
          />
        ) : null}
      </div>

      {hasSticky ? (
        <div
          className={h.stickyCtaBar}
          role="region"
          aria-label="Akce s vybranými nabídkami"
        >
          <div className={h.stickyCtaInner}>
            <p className={h.stickyCtaHint}>
              {disabledBulk ? HLEDANI_STICKY_CTA.hint : null}
            </p>
            <div className={h.stickyCtaButtons}>
              <button
                type="button"
                className={h.stickyCtaPrimary}
                disabled={disabledBulk}
                onClick={addSelectedToList}
              >
                {HLEDANI_STICKY_CTA.addSelected}
              </button>
              <button
                type="button"
                className={h.stickyCtaSecondary}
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

function FeaturedTopCard({
  offer,
  statusDateYmd,
  detailBaseHref,
  productCardsByOfferId,
}: {
  offer: OfferRow;
  statusDateYmd: string;
  detailBaseHref: string;
  productCardsByOfferId?: Record<string, ProductCardData>;
}) {
  const card = cardForOfferFromServerMap(
    offer,
    0,
    statusDateYmd,
    productCardsByOfferId,
  );
  const href = card.detailSlug
    ? `${detailBaseHref}${detailBaseHref.includes("?") ? "&" : "?"}nabidka=${encodeURIComponent(card.detailSlug)}`
    : card.detailPath;
  if (!href) return null;
  const savings = savingsVersusReferenceKc(offer);
  const title = formatOfferHeadingSubtitle(offer);
  const refP =
    card.hasSale && card.originalPrice > card.currentPrice
      ? card.originalPrice
      : null;

  return (
    <article className={h.cardTop}>
      <Link href={href} className={h.cardLinkBlock}>
        <div className={h.cardTopInner}>
          <div>
            <OfferCardImageWithFallback
              primary={card.imageUrl}
              fallback={card.imageFallbackUrl}
              alt=""
              className={h.cardTopImage}
              loading="lazy"
              placeholder={
                <div
                  className={h.cardTopImage}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    fontSize: "2rem",
                  }}
                >
                  📷
                </div>
              }
            />
          </div>
          <div>
            <span className={h.cardTopBadge}>{HLEDANI_PAGE.topBadge}</span>
            <h3 className={h.cardTopTitle}>{title}</h3>
            <p className={h.cardTopStore}>{storeLocalityLine(offer, card)}</p>
            <div className={h.priceRow}>
              <span className={h.priceToday}>
                {HLEDANI_PAGE.todayLabel}: {formatKcWhole(card.currentPrice)}
              </span>
              {refP != null ? (
                <span className={h.refPrice}>
                  {HLEDANI_PAGE.usuallyLabel}: {formatKcWhole(refP)}
                </span>
              ) : null}
              {savings > 0 ? (
                <span className={h.savePill}>
                  {HLEDANI_PAGE.saveLabel} {formatKcWhole(savings)}
                </span>
              ) : null}
            </div>
            <p className={styles.cardMicro}>{HLEDANI_RESULTS_CARDS.cardMicro}</p>
          </div>
        </div>
      </Link>
    </article>
  );
}

function SponsoredCard({
  offer,
  statusDateYmd,
  detailBaseHref,
  productCardsByOfferId,
}: {
  offer: OfferRow;
  statusDateYmd: string;
  detailBaseHref: string;
  productCardsByOfferId?: Record<string, ProductCardData>;
}) {
  const card = cardForOfferFromServerMap(
    offer,
    1,
    statusDateYmd,
    productCardsByOfferId,
  );
  const href = card.detailSlug
    ? `${detailBaseHref}${detailBaseHref.includes("?") ? "&" : "?"}nabidka=${encodeURIComponent(card.detailSlug)}`
    : card.detailPath;
  if (!href) return null;
  const title = formatOfferHeadingSubtitle(offer);
  const savings = savingsVersusReferenceKc(offer);

  return (
    <article className={h.cardSponsored}>
      <div className={h.cardSponsoredBadge}>{HLEDANI_PAGE.sponsoredBadge}</div>
      <p className={h.cardSponsoredNote}>{HLEDANI_PAGE.sponsoredFormatNote}</p>
      <div className={h.cardSponsoredBody}>
        <h3 className={h.cardTopTitle}>{title}</h3>
        <p className={h.cardTopStore}>{storeLocalityLine(offer, card)}</p>
        <div className={h.priceRow}>
          <span className={h.priceToday}>
            {HLEDANI_PAGE.actionLabel}: {formatKcWhole(card.currentPrice)}
          </span>
          {savings > 0 ? (
            <span className={h.refPrice}>
              {HLEDANI_PAGE.saveLabel} ~{formatKcWhole(savings)}
            </span>
          ) : null}
        </div>
        <div className={h.ctaRow}>
          <span className={h.btnGhost}>{HLEDANI_PAGE.sponsoredCta}</span>
          <Link href={href} className={h.btnGhost}>
            {HLEDANI_PAGE.detailCta}
          </Link>
        </div>
        <p className={styles.cardMicro}>{HLEDANI_RESULTS_CARDS.cardMicro}</p>
      </div>
    </article>
  );
}

function PartnerCard({
  offer,
  statusDateYmd,
  onAdd,
  detailBaseHref,
  productCardsByOfferId,
}: {
  offer: OfferRow;
  statusDateYmd: string;
  onAdd: () => void;
  detailBaseHref: string;
  productCardsByOfferId?: Record<string, ProductCardData>;
}) {
  const card = cardForOfferFromServerMap(
    offer,
    2,
    statusDateYmd,
    productCardsByOfferId,
  );
  const href = card.detailSlug
    ? `${detailBaseHref}${detailBaseHref.includes("?") ? "&" : "?"}nabidka=${encodeURIComponent(card.detailSlug)}`
    : card.detailPath;
  if (!href) return null;
  const title = formatOfferHeadingSubtitle(offer);
  const savings = savingsVersusReferenceKc(offer);

  return (
    <article className={h.cardPartner}>
      <div className={h.cardLinkBlock}>
        <span className={h.cardPartnerBadge}>{HLEDANI_PAGE.partnerBadge}</span>
        <p className={h.cardPartnerNote}>{HLEDANI_PAGE.partnerFormatNote}</p>
        <h3 className={h.cardTopTitle}>{title}</h3>
        <p className={h.cardTopStore}>{storeLocalityLine(offer, card)}</p>
        <div className={h.priceRow}>
          <span className={h.priceToday}>
            {HLEDANI_PAGE.todayLabel}: {formatKcWhole(card.currentPrice)}
          </span>
          {savings > 0 ? (
            <span className={h.savePill}>+ {formatKcWhole(savings)}</span>
          ) : null}
        </div>
        <div className={h.ctaRow}>
          <span className={h.btnGhost}>{HLEDANI_PAGE.partnerPrimaryCta}</span>
          <button type="button" className={h.btnGhost} onClick={onAdd}>
            {HLEDANI_PAGE.addToCart}
          </button>
          <Link href={href} className={h.btnGhost}>
            {HLEDANI_PAGE.detailCta}
          </Link>
        </div>
        <p className={styles.cardMicro}>{HLEDANI_RESULTS_CARDS.cardMicro}</p>
      </div>
    </article>
  );
}

function CompactRow({
  offer,
  index,
  statusDateYmd,
  selected,
  toggleSelected,
  detailBaseHref,
  productCardsByOfferId,
}: {
  offer: OfferRow;
  index: number;
  statusDateYmd: string;
  selected: Set<string>;
  toggleSelected: (o: OfferRow) => void;
  detailBaseHref: string;
  productCardsByOfferId?: Record<string, ProductCardData>;
}) {
  const card = cardForOfferFromServerMap(
    offer,
    index,
    statusDateYmd,
    productCardsByOfferId,
  );
  const href = card.detailSlug
    ? `${detailBaseHref}${detailBaseHref.includes("?") ? "&" : "?"}nabidka=${encodeURIComponent(card.detailSlug)}`
    : card.detailPath;
  if (!href) return null;
  const savings = savingsVersusReferenceKc(offer);
  const heading = formatOfferHeadingSubtitle(offer);
  const k = offerCardMapKey(offer);
  const waitDays = daysUntilValidFrom(offer);
  const waitBadge =
    card.status === "wait" && waitDays != null && waitDays > 0
      ? `Sleva za ${waitDays} d.`
      : null;

  const stClass = statusClass(card.status);
  const { emoji, label } = statusEmojiLabel(card.status);
  const statusLine =
    card.status === "wait" && waitDays != null && waitDays > 0
      ? `${emoji} Počkej ${waitDays} d.`
      : `${emoji} ${label}`;

  const mainLine =
    savings > 0
      ? `${HLEDANI_RESULTS_CARDS.mainDiffPrefix} ${formatKcWhole(savings)}`
      : HLEDANI_RESULTS_CARDS.mainDiffNone;

  return (
    <li className={styles.cardItem}>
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
            placeholder={<div className={styles.cardThumbPlaceholder}>🖼</div>}
          />
        </div>
        <Link href={href} className={styles.cardLink}>
          {waitBadge ? (
            <p className={h.cardPartnerBadge} style={{ marginBottom: "0.35rem" }}>
              {waitBadge}
            </p>
          ) : null}
          <h3 className={styles.cardTitle}>{heading}</h3>
          <p
            className={
              savings > 0 ? styles.cardMainDiff : styles.cardMainDiffMuted
            }
          >
            {mainLine}
          </p>
          <p className={`${styles.cardStatus} ${stClass}`}>{statusLine}</p>
          <p className={styles.cardHint}>{hintForStatus(card.status)}</p>
          <p className={styles.cardStoreLine}>{storeLocalityLine(offer, card)}</p>
          <p className={styles.cardMicro}>{HLEDANI_RESULTS_CARDS.cardMicro}</p>
        </Link>
      </div>
    </li>
  );
}

function NegativeCard({
  offer,
  statusDateYmd,
  detailBaseHref,
  productCardsByOfferId,
}: {
  offer: OfferRow;
  statusDateYmd: string;
  detailBaseHref: string;
  productCardsByOfferId?: Record<string, ProductCardData>;
}) {
  const card = cardForOfferFromServerMap(
    offer,
    0,
    statusDateYmd,
    productCardsByOfferId,
  );
  const href = card.detailSlug
    ? `${detailBaseHref}${detailBaseHref.includes("?") ? "&" : "?"}nabidka=${encodeURIComponent(card.detailSlug)}`
    : card.detailPath;
  if (!href) return null;
  const title = formatOfferHeadingSubtitle(offer);

  return (
    <article className={h.cardNegative}>
      <div className={h.cardLinkBlock}>
        <p className={h.cardNegativeTitle}>
          {HLEDANI_PAGE.negativePrefix} {title}
        </p>
        <p className={h.priceToday}>
          {HLEDANI_PAGE.todayLabel}: {formatKcWhole(card.currentPrice)}
        </p>
        <div className={h.ctaRow}>
          <span className={h.cardNegativeBtn}>{HLEDANI_PAGE.negativeButton}</span>
          <Link href={href} className={h.btnGhost}>
            {HLEDANI_PAGE.detailCta}
          </Link>
        </div>
        <p className={styles.cardMicro}>{HLEDANI_RESULTS_CARDS.cardMicro}</p>
      </div>
    </article>
  );
}
