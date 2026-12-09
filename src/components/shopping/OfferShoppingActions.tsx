"use client";

import { useMemo } from "react";
import { useShoppingList } from "@/hooks/useShoppingList";
import { shoppingEntriesHaveSameIdentity } from "@/lib/shoppingListTypes";
import type { OfferRow } from "@/lib/offerDisplay";
import styles from "./OfferShoppingActions.module.css";

type Props = {
  offer: OfferRow;
  /** `table` = kompaktní buňka v tabulce, `card` = plná šířka pod kartou na přehledu */
  layout?: "table" | "card";
  /** Zelené hlavní CTA na detailu nabídky */
  variant?: "default" | "detailPrimary";
  /** Volitelné texty (např. detail nabídky — „Nabídková karta“). */
  labelAdd?: string;
  labelInList?: string;
};

/**
 * Jedno tlačítko: přidá **konkrétní řádek nabídky** do Nabídkové karty (seznam).
 * Třídění podle kategorie/obchodu je na stránce /nabidkova-karta.
 */
export function OfferShoppingActions({
  offer,
  layout = "table",
  variant = "default",
  labelAdd,
  labelInList,
}: Props) {
  const { addProductFromOffer, previewKeyForOffer, entries } = useShoppingList();

  const productKey = useMemo(
    () => previewKeyForOffer(offer),
    [offer, previewKeyForOffer],
  );

  const inList = entries.some((entry) => entry.listKey === productKey ||
    shoppingEntriesHaveSameIdentity(entry, { type: "product", offerId: String(offer.id), label: "" }),
  );

  const wrapClass =
    layout === "card" ? `${styles.wrap} ${styles.wrapCard}` : styles.wrap;

  const btnClass =
    layout === "card"
      ? variant === "detailPrimary"
        ? `${styles.btnCard} ${styles.btnCardDetailPrimary}`
        : styles.btnCard
      : styles.btn;

  return (
    <div className={wrapClass}>
      <button
        type="button"
        className={btnClass}
        disabled={inList}
        title={
          inList
            ? (labelInList ?? "Už je v Nabídkové kartě")
            : (labelAdd ?? "Přidat tuto nabídku do Nabídkové karty")
        }
        onClick={() => addProductFromOffer(offer)}
      >
        {inList
          ? (labelInList ?? "V Nabídkové kartě")
          : (labelAdd ?? "Přidat do Nabídkové karty")}
      </button>
    </div>
  );
}
