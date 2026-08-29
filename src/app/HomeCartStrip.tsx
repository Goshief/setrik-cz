"use client";

import { useMemo } from "react";
import Link from "next/link";
import { useShoppingList } from "@/hooks/useShoppingList";
import type { ShoppingListEntry } from "@/lib/shoppingListTypes";
import { HOME_LANDING } from "./homeCopy";
import { HomeCategoriesBlock } from "./HomeCenitoBlocks";
import landing from "./homeLanding.module.css";

function nabidkySlovo(n: number): string {
  if (n === 1) return "položka";
  if (n >= 2 && n <= 4) return "položky";
  return "položek";
}

function sumCartSavingsFromFeed(
  entries: ShoppingListEntry[],
  offerSavingsById: Record<string, number>,
): number {
  let sum = 0;
  for (const e of entries) {
    if (!e.offerId) continue;
    const s = offerSavingsById[e.offerId];
    if (typeof s === "number" && s > 0) sum += s * e.quantity;
  }
  return Math.round(sum);
}

type Props = {
  /** Orientační rozdíl z aktuálního feedu na úvodní stránce, klíč = id nabídky */
  offerSavingsById: Record<string, number>;
};

export function HomeCartStrip({ offerSavingsById }: Props) {
  const { entries, count } = useShoppingList();

  const savingsSum = useMemo(
    () => sumCartSavingsFromFeed(entries, offerSavingsById),
    [entries, offerSavingsById],
  );

  const countPhrase = `${count} ${nabidkySlovo(count)}`;

  return (
    <section className={landing.cartStrip} aria-labelledby="home-cart-title">
      <div className={landing.cartStripLeft}>
        <span className={landing.cartIconWrap} aria-hidden="true">
          <span className={landing.cartIcon}>🛒</span>
          <span className={landing.cartHeart}>❤️</span>
        </span>
        <div>
          <h2 id="home-cart-title" className={landing.cartTitle}>
            {HOME_LANDING.cartTitle}
          </h2>
          <p className={landing.cartMeta}>
            {count === 0
              ? HOME_LANDING.cartEmpty
              : savingsSum > 0
                ? HOME_LANDING.cartLineSavings(countPhrase, savingsSum)
                : `${countPhrase} · ${HOME_LANDING.cartLineNoMatch}`}
          </p>
          {count > 0 && savingsSum > 0 ? (
            <p className={landing.cartMetaMicro}>
              Součet orientačních rozdílů jen u položek z aktuálního výřezu feedu
              na této stránce.
            </p>
          ) : null}
        </div>
      </div>
      <Link href="/muj-nakupni-seznam" className={landing.cartCta}>
        {HOME_LANDING.cartCta}
      </Link>
      <HomeCategoriesBlock embedded />
    </section>
  );
}
