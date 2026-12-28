"use client";

import Link from "next/link";
import { OfferCardImageWithFallback } from "@/components/OfferCardImageWithFallback";
import { getProductTypeImageUrl, inferProductTypeImageKey } from "@/lib/product-types";
import { shoppingListIllustration } from "@/lib/shoppingListIllustration";
import { Check, Package, ShoppingBasket, Trash2 } from "lucide-react";
import { useCallback, useState } from "react";
import { useShoppingList } from "@/hooks/useShoppingList";
import type { ShoppingListEntry } from "@/lib/shoppingListTypes";
import type { OfferRow } from "@/lib/offerDisplay";
import { bestOfferForShoppingEntry } from "@/lib/shoppingListScenarios";
import { bestPayableOfferKc } from "@/lib/shoppingListOfferBestPrice";
import { mapOfferRowToProductCard } from "@/lib/mapOfferToProductCard";
import { getOfferPackagingPresentation } from "@/lib/offerPackaging";
import {
  loadCheckedListKeys,
  saveCheckedListKeys,
} from "@/lib/shoppingListCheckedStorage";
import styles from "./HomeShoppingListPanel.module.css";

const MAX_VISIBLE_ITEMS = 8;

type Props = {
  offers: OfferRow[];
};

type ViewProps = Props & {
  entries: ShoppingListEntry[];
  checked: Set<string>;
  onToggleChecked: (listKey: string) => void;
  onRemove: (listKey: string) => void;
  onIncrement: (listKey: string) => void;
  onDecrement: (listKey: string) => void;
};

type PanelRow = {
  entry: ShoppingListEntry;
  title: string;
  packaging: string | null;
  store: string | null;
  imageUrl: string | null;
  fallbackUrl: string | null;
  illustrationUrl: string;
  rowTotal: number | null;
};

function formatKc(value: number): string {
  return `${new Intl.NumberFormat("cs-CZ", {
    maximumFractionDigits: 2,
  }).format(Math.round(value * 100) / 100)} Kč`;
}

function itemCountText(count: number): string {
  if (count === 1) return "1 položka";
  if (count >= 2 && count <= 4) return `${count} položky`;
  return `${count} položek`;
}

export function HomeShoppingListPanel({ offers }: Props) {
  const {
    entries,
    removeEntry,
    incrementQuantity,
    decrementQuantity,
  } = useShoppingList();
  const [checked, setChecked] = useState<Set<string>>(loadCheckedListKeys);

  const toggleChecked = useCallback((listKey: string) => {
    setChecked((previous) => {
      const next = new Set(previous);
      if (next.has(listKey)) next.delete(listKey);
      else next.add(listKey);
      saveCheckedListKeys(next);
      return next;
    });
  }, []);

  return (
    <HomeShoppingListPanelView
      entries={entries}
      offers={offers}
      checked={checked}
      onToggleChecked={toggleChecked}
      onRemove={removeEntry}
      onIncrement={incrementQuantity}
      onDecrement={decrementQuantity}
    />
  );
}

export function HomeShoppingListPanelView({
  entries,
  offers,
  checked,
  onToggleChecked,
  onRemove,
  onIncrement,
  onDecrement,
}: ViewProps) {
  const allRows = resolveHomeShoppingListRows(entries, offers);
  const rows = allRows.slice(0, MAX_VISIBLE_ITEMS);

  const totalQuantity = entries.reduce(
    (sum, entry) => sum + entry.quantity,
    0,
  );
  const totalPrice = allRows.reduce(
    (sum, row) => sum + (row.rowTotal ?? 0),
    0,
  );
  const hasKnownPrice = allRows.some((row) => row.rowTotal != null);

  return (
    <aside className={styles.panel} aria-labelledby="home-shopping-list-title">
      <header className={styles.header}>
        <div>
          <h2 id="home-shopping-list-title" className={styles.title}>
            <ShoppingBasket size={21} aria-hidden="true" /> Můj nákupní seznam
          </h2>
          <p className={styles.count}>
            {itemCountText(entries.length)} · {totalQuantity} ks
          </p>
        </div>
      </header>

      {entries.length === 0 ? (
        <div className={styles.empty}>
          <p>Seznam je zatím prázdný. Přidejte první nabídku z přehledu.</p>
          <Link href="/hledani" className={styles.emptyCta}>
            Najít nabídky
          </Link>
        </div>
      ) : (
        <>
          <ul className={styles.list}>
            {rows.map(({ entry, title, packaging, store, rowTotal, imageUrl, fallbackUrl, illustrationUrl }) => {
              const isChecked = checked.has(entry.listKey);
              return (
                <li key={entry.listKey} className={styles.item}>
                  <button
                    type="button"
                    className={isChecked ? styles.checkOn : styles.checkOff}
                    onClick={() => onToggleChecked(entry.listKey)}
                    aria-label={
                      isChecked
                        ? `Vrátit do seznamu: ${title}`
                        : `Označit jako dokončené: ${title}`
                    }
                    aria-pressed={isChecked}
                  >
                    {isChecked ? <Check size={13} aria-hidden="true" /> : ""}
                  </button>
                  <span className={styles.itemVisual} aria-hidden="true">
                    <OfferCardImageWithFallback primary={imageUrl} fallback={fallbackUrl} lastResort={illustrationUrl} alt={title} loading="lazy" placeholder={<Package size={18} />} />
                  </span>
                  <div className={styles.itemBody}>
                    <strong className={isChecked ? styles.itemTitleDone : styles.itemTitle}>
                      {title}
                    </strong>
                    {packaging ? (
                      <span className={styles.itemPackaging}>{packaging}</span>
                    ) : null}
                    <div className={styles.itemDetails}>
                      <div
                        className={styles.quantityControl}
                        role="group"
                        aria-label={`Množství: ${title}`}
                      >
                        <button
                          type="button"
                          className={styles.quantityButton}
                          onClick={() => onDecrement(entry.listKey)}
                          disabled={entry.quantity === 1}
                          aria-label={`Snížit množství: ${title}`}
                        >
                          −
                        </button>
                        <span className={styles.quantityValue} aria-live="polite">
                          {entry.quantity} ks
                        </span>
                        <button
                          type="button"
                          className={styles.quantityButton}
                          onClick={() => onIncrement(entry.listKey)}
                          aria-label={`Zvýšit množství: ${title}`}
                        >
                          +
                        </button>
                      </div>
                      {store ? <span className={styles.itemMeta}>{store}</span> : null}
                    </div>
                  </div>
                  <span className={styles.price}>
                    {rowTotal == null ? "—" : formatKc(rowTotal)}
                  </span>
                  <button
                    type="button"
                    className={styles.remove}
                    onClick={() => onRemove(entry.listKey)}
                    aria-label={`Odebrat: ${title}`}
                  >
                    <Trash2 size={14} aria-hidden="true" />
                  </button>
                </li>
              );
            })}
          </ul>

          {entries.length > MAX_VISIBLE_ITEMS ? (
            <Link href="/muj-nakupni-seznam" prefetch={false} className={styles.showAll}>
              Zobrazit všechny ({entries.length})
            </Link>
          ) : null}

          <div className={styles.totalRow}>
            <span>Celkem</span>
            <strong>{hasKnownPrice ? formatKc(totalPrice) : "—"}</strong>
          </div>

          <Link href="/muj-nakupni-seznam" prefetch={false} className={styles.primaryCta}>
            Přejít do nákupního seznamu
          </Link>
        </>
      )}
    </aside>
  );
}

export function resolveHomeShoppingListRows(
  entries: ShoppingListEntry[],
  offers: OfferRow[],
): PanelRow[] {
  return entries.map((entry) => {
    const offer = bestOfferForShoppingEntry(entry, offers);
    const card = offer ? mapOfferRowToProductCard(offer, 0) : null;
    const unitPrice = offer ? bestPayableOfferKc(offer) : null;
    const presentation = offer
      ? getOfferPackagingPresentation(offer)
      : { name: entry.label, packaging: null };
    const inferredImageKey = inferProductTypeImageKey(
      entry.label, null, presentation.name, null, null, entry.category ?? null,
    );
    return {
      entry,
      title: presentation.name,
      packaging: presentation.packaging,
      store: card?.store ?? null,
      imageUrl: card?.imageUrl ?? null,
      fallbackUrl: card?.imageFallbackUrl ?? getProductTypeImageUrl(inferredImageKey),
      illustrationUrl: shoppingListIllustration(entry.label, entry.category),
      rowTotal: unitPrice == null ? null : unitPrice * entry.quantity,
    };
  });
}

