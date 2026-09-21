"use client";

import Link from "next/link";
import { useShoppingList } from "@/hooks/useShoppingList";
import { useHomeOffersLive } from "./HomeLandingOffers";
import landing from "./homeLanding.module.css";

const kc = new Intl.NumberFormat("cs-CZ", { maximumFractionDigits: 0 });

function useVisibleCartSavings() {
  const { entries } = useShoppingList();
  const { offerSavingsById } = useHomeOffersLive();
  let total = 0;
  let matched = 0;
  for (const entry of entries) {
    if (!entry.offerId) continue;
    const difference = offerSavingsById[entry.offerId];
    if (typeof difference !== "number" || !Number.isFinite(difference) || difference <= 0) continue;
    total += difference * entry.quantity;
    matched += 1;
  }
  return { total: Math.round(total), matched };
}

/** No hard-coded Kč or percentage: empty/unmatched lists never claim savings. */
export function HomeHeroSavingsBadgeLive() {
  const { total } = useVisibleCartSavings();
  return (
    <div className={landing.heroSavingsBadge}>
      <span>Potenciální úspora</span>
      <strong>{total > 0 ? `${kc.format(total)} Kč` : "Podle vašeho seznamu"}</strong>
      <small>{total > 0 ? "U vybraných akčních položek" : "Přidejte nabídky do nákupního seznamu"}</small>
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
