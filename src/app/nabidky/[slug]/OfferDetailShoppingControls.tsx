"use client";

import { Check, ListPlus, Minus, Plus, Trash2 } from "lucide-react";
import { useShoppingList } from "@/hooks/useShoppingList";
import type { OfferRow } from "@/lib/offerDisplay";
import { shoppingEntriesHaveSameIdentity } from "@/lib/shoppingListTypes";
import styles from "./OfferDetailShoppingControls.module.css";

type Props = {
  offer: OfferRow;
  listKey: string;
};

export function OfferDetailShoppingControls({ offer, listKey }: Props) {
  const {
    entries,
    addProductFromOffer,
    incrementQuantity,
    decrementQuantity,
    removeEntry,
  } = useShoppingList();

  const entry = entries.find((item) => item.listKey === listKey) ??
    entries.find((item) => shoppingEntriesHaveSameIdentity(item, {
      type: "product",
      offerId: String(offer.id),
      label: "",
    }));
  const entryKey = entry?.listKey ?? listKey;
  const quantity = entry?.quantity ?? 1;
  const inList = entry != null;

  return (
    <div className={styles.panel} data-testid="offer-detail-shopping">
      <div className={styles.quantity} aria-label="Množství balení">
        <button
          type="button"
          aria-label="Snížit množství"
          disabled={!inList || quantity <= 1}
          onClick={() => decrementQuantity(entryKey)}
        >
          <Minus aria-hidden="true" size={21} strokeWidth={2.2} />
        </button>
        <output aria-live="polite">{quantity} ks</output>
        <button
          type="button"
          aria-label="Zvýšit množství"
          disabled={!inList}
          onClick={() => incrementQuantity(entryKey)}
        >
          <Plus aria-hidden="true" size={21} strokeWidth={2.2} />
        </button>
      </div>

      <button
        type="button"
        className={inList ? styles.inListButton : styles.addButton}
        disabled={inList}
        onClick={() => addProductFromOffer(offer)}
      >
        {inList ? (
          <Check aria-hidden="true" size={22} />
        ) : (
          <ListPlus aria-hidden="true" size={22} />
        )}
        {inList ? "V seznamu" : "Přidat do seznamu"}
      </button>

      {inList ? (
        <button
          type="button"
          className={styles.removeButton}
          onClick={() => removeEntry(entryKey)}
        >
          <Trash2 aria-hidden="true" size={17} />
          Odebrat ze seznamu
        </button>
      ) : null}
    </div>
  );
}
