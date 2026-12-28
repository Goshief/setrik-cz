"use client";

import Link from "next/link";
import { useShoppingList } from "@/hooks/useShoppingList";
import { useHomeOffersLive } from "./HomeLandingOffers";
import { calculateShoppingListSavings } from "@/lib/shoppingListScenarios";
import landing from "./homeLanding.module.css";

const kc = new Intl.NumberFormat("cs-CZ", { maximumFractionDigits: 0 });

function useVisibleCartSavings() {
  const { entries } = useShoppingList();
  const { view } = useHomeOffersLive();
  // The same source and formula as the shopping-list savings summary.
  // The public homepage feed is capped; never claim it covers missing entries.
  return calculateShoppingListSavings(entries, view.offers, view.statusDateYmd);
}

/** No hard-coded Kč or percentage: empty/unmatched lists never claim savings. */
export function HomeHeroSavingsBadgeLive() {
  const savings = useVisibleCartSavings();
  return (
    <div className={landing.heroSavingsBadge}>
      <span>Potenciální úspora</span>
      <strong>{savings.savingsKc > 0 ? (savings.percent != null ? `−${savings.percent} %` : `${kc.format(savings.savingsKc)} Kč`) : "Podle vašeho seznamu"}</strong>
      <small>{savings.savingsKc > 0 ? `${kc.format(savings.savingsKc)} Kč u ${savings.discountedEntryCount} doložených akčních položek z ${savings.entryCount} v seznamu` : savings.entryCount === 0 ? "Přidejte nabídky do nákupního seznamu" : "Z dostupných nabídek zatím nelze doložit úsporu."}</small>
      <Link href="/jak-pocitame-usporu" prefetch={false}>Jak počítáme úsporu →</Link>
    </div>
  );
}

export function HomeSavingsCardLive() {
  const savings = useVisibleCartSavings();
  return (
    <div className={landing.savingCard}>
      <span className={landing.savingLabel}>Odhadovaná úspora tohoto nákupu</span>
      <strong>{savings.savingsKc > 0 ? `${kc.format(savings.savingsKc)} Kč` : "Spočítejte si úsporu"}</strong>
      <p>{savings.savingsKc > 0
        ? `Orientační rozdíl u ${savings.discountedEntryCount} doložených akčních položek z ${savings.entryCount} v seznamu; ostatní nejsou do úspory započteny.`
        : "Přidejte akční produkty do nákupního seznamu a uvidíte orientační rozdíl v cenách."}</p>
      <Link href="/muj-nakupni-seznam" prefetch={false}>Můj nákupní seznam →</Link>
      <Link href="/jak-pocitame-usporu" prefetch={false}>Metodika výpočtu →</Link>
    </div>
  );
}
