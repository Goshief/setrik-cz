"use client";

import Link from "next/link";
import { useShoppingList } from "@/hooks/useShoppingList";
import { useHomeOffersLive } from "./HomeLandingOffers";
import { stableOfferIdString } from "@/lib/offerId";
import { resolveOfferPrice } from "@/domain/offers/priceModel";
import landing from "./homeLanding.module.css";

const kc = new Intl.NumberFormat("cs-CZ", { maximumFractionDigits: 0 });

function useVisibleCartSavings() {
  const { entries } = useShoppingList();
  const { offerSavingsById, view } = useHomeOffersLive();
  // ShoppingListEntry.offerId is a string; use a string-keyed map rather than
  // inferring the narrower branded OfferId type from stableOfferIdString.
  const offersById = new Map<string, (typeof view.offers)[number]>(
    view.offers.map((offer): [string, (typeof view.offers)[number]] => [stableOfferIdString(offer.id), offer]),
  );
  let total = 0;
  let referenceTotal = 0;
  let percentIsComplete = true;
  let matched = 0;
  for (const entry of entries) {
    if (!entry.offerId) continue;
    const difference = offerSavingsById[entry.offerId];
    if (typeof difference !== "number" || !Number.isFinite(difference) || difference <= 0) continue;
    const quantity = Number(entry.quantity);
    if (!Number.isFinite(quantity) || quantity <= 0) continue;
    total += difference * quantity;
    matched += 1;
    const offer = offersById.get(entry.offerId);
    const price = offer ? resolveOfferPrice(offer, "shopping", view.statusDateYmd) : null;
    const reference = price?.referencePrice;
    if (reference != null && Number.isFinite(reference) && reference > 0) {
      referenceTotal += reference * quantity;
    } else {
      percentIsComplete = false;
    }
  }
  const rounded = Math.round(total);
  const percent = rounded > 0 && percentIsComplete && referenceTotal > 0
    ? Math.round((total / referenceTotal) * 100)
    : null;
  return { total: rounded, matched, percent };
}

/** No hard-coded Kč or percentage: empty/unmatched lists never claim savings. */
export function HomeHeroSavingsBadgeLive() {
  const { total, percent } = useVisibleCartSavings();
  return (
    <div className={landing.heroSavingsBadge}>
      <span>Potenciální úspora</span>
      <strong>{total > 0 ? (percent != null ? `−${percent} %` : `${kc.format(total)} Kč`) : "Podle vašeho seznamu"}</strong>
      <small>{total > 0 ? (percent != null ? `${kc.format(total)} Kč u vybraných akčních položek` : "U vybraných akčních položek") : "Přidejte nabídky do nákupního seznamu"}</small>
    </div>
  );
}

export function HomeSavingsCardLive() {
  const { total, matched } = useVisibleCartSavings();
  return (
    <div className={landing.savingCard}>
      <span className={landing.savingLabel}>Odhadovaná úspora tohoto nákupu</span>
      <strong>{total > 0 ? `${kc.format(total)} Kč` : "Spočítejte si úsporu"}</strong>
      <p>{total > 0
        ? `Orientační rozdíl oproti referenčním cenám u ${matched} položek z aktuálního výběru.`
        : "Přidejte akční produkty do nákupního seznamu a uvidíte orientační rozdíl v cenách."}</p>
      <Link href="/muj-nakupni-seznam">Můj nákupní seznam →</Link>
    </div>
  );
}
