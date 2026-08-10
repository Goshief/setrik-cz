"use client";

import Link from "next/link";
import { useShoppingList } from "@/hooks/useShoppingList";
import type { OfferRow } from "@/lib/offerDisplay";
import { estimateShoppingListSavingsKc } from "@/lib/estimateShoppingListSavings";
import { formatDiffAmountLabel, HOME_NABIDKOVA_KARTA } from "./homeCopy";
import styles from "./page.module.css";

type Props = {
  offers: OfferRow[];
};

/**
 * Rychlý náhled Nabídkové karty (položky v seznamu).
 */
export function HomeNabidkovaKartaPreview({ offers }: Props) {
  const { entries, count } = useShoppingList();

  if (count === 0) return null;

  const savings = estimateShoppingListSavingsKc(entries, offers);
  const rounded = Math.max(0, Math.round(savings));

  return (
    <section
      className={styles.kartaPreview}
      aria-labelledby="karta-preview-title"
    >
      <h2 id="karta-preview-title" className={styles.kartaPreviewTitle}>
        {HOME_NABIDKOVA_KARTA.title}
      </h2>
      <p className={styles.kartaPreviewLine}>
        {formatDiffAmountLabel(rounded)}
      </p>
      <Link href="/muj-nakupni-seznam" className={styles.kartaPreviewCta}>
        {HOME_NABIDKOVA_KARTA.cta}
      </Link>
    </section>
  );
}
