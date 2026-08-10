"use client";

import Link from "next/link";
import { useMemo } from "react";
import { useShoppingList } from "@/hooks/useShoppingList";
import { formatDateCs } from "@/lib/offerDisplay";
import type { OfferRow } from "@/lib/offerDisplay";
import {
  computeShoppingPlan,
  type ShoppingPlanVariant,
} from "@/lib/shoppingPlan";
import styles from "./plan-nakupu.module.css";

type Props = { offers: OfferRow[] };

const money = new Intl.NumberFormat("cs-CZ", {
  minimumFractionDigits: 0,
  maximumFractionDigits: 2,
});

function formatKc(value: number): string {
  return `${money.format(value)} Kč`;
}

function itemWord(count: number): string {
  if (count === 1) return "položka";
  if (count >= 2 && count <= 4) return "položky";
  return "položek";
}

function recommendationText(variant: ShoppingPlanVariant | undefined): string {
  if (!variant || variant.totalKc == null) {
    return "Z dostupných dat zatím nelze doporučit variantu, která pokryje celý seznam.";
  }
  const stores =
    variant.storeNames.length > 0
      ? ` v ${variant.storeNames.join(" + ")}`
      : "";
  return `Podle doložených cen vychází nejlépe „${variant.title}“ za ${formatKc(
    variant.totalKc,
  )}${stores}. Varianta pokrývá celý seznam.`;
}

export function PlanNakupuClient({ offers }: Props) {
  const { entries } = useShoppingList();
  const plan = useMemo(
    () => computeShoppingPlan(entries, offers),
    [entries, offers],
  );
  const recommended = plan.variants.find(
    (variant) => variant.id === plan.recommendedVariantId,
  );
  return (
    <>
      <header className={styles.hero}>
        <p className={styles.eyebrow}>Plán nákupu</p>
        <h1>Jak chceš nakoupit?</h1>
        <p className={styles.intro}>
          Porovnali jsme tvůj seznam a našli nejlepší způsoby, jak ho nakoupit.
        </p>
        <div className={styles.summary} aria-label="Shrnutí plánu">
          <div>
            <span>Počet položek</span>
            <strong>
              {plan.itemCount} {itemWord(plan.itemCount)}
            </strong>
          </div>
          <div>
            <span>Pokryté položky</span>
            <strong>
              {plan.coveredItemCount} z {plan.itemCount}
            </strong>
          </div>
          <div>
            <span>Možná úspora</span>
            <strong>
              {plan.possibleSavingsKc != null
                ? formatKc(plan.possibleSavingsKc)
                : "Nelze určit"}
            </strong>
          </div>
        </div>
      </header>

      {plan.itemCount === 0 ? (
        <section className={styles.emptyState} aria-labelledby="empty-title">
          <h2 id="empty-title">Nákupní seznam je prázdný</h2>
          <p>Přidej položky a potom se sem vrať pro doložené porovnání.</p>
          <Link href="/muj-nakupni-seznam">Upravit nákupní seznam</Link>
        </section>
      ) : (
        <>
          <section aria-labelledby="variants-title">
            <div className={styles.sectionHeading}>
              <div>
                <p className={styles.sectionKicker}>Dostupné možnosti</p>
                <h2 id="variants-title">Porovnání variant</h2>
              </div>
              <p>Cenu a úsporu uvádíme jen pro kompletně pokrytý seznam.</p>
            </div>
            <div
              className={styles.variantGrid}
            >
              {plan.variants.map((variant) => (
                <PlanVariantCard
                  key={variant.id}
                  variant={variant}
                  recommended={variant.id === plan.recommendedVariantId}
                />
              ))}
            </div>
          </section>

          <section
            className={styles.esterka}
            aria-labelledby="esterka-title"
          >
            <div>
              <p className={styles.esterkaLabel}>Esterka doporučuje</p>
              <h2 id="esterka-title">Rozhodnutí podle vypočtených variant</h2>
            </div>
            <p>{recommendationText(recommended)}</p>
            <small>
              Doporučení vychází z aktuálně dostupných nabídek a nemusí
              zahrnovat všechny prodejny nebo podmínky akcí.
            </small>
          </section>

          <div className={styles.actions}>
            <Link href="/muj-nakupni-seznam">
              Upravit nákupní seznam
            </Link>
          </div>
        </>
      )}

      <p className={styles.disclaimer}>
        Plán nezohledňuje skladovou dostupnost konkrétní prodejny, cestovní
        náklady ani budoucí ceny, které ještě nejsou v datech.
      </p>
    </>
  );
}

function PlanVariantCard({
  variant,
  recommended,
}: {
  variant: ShoppingPlanVariant;
  recommended: boolean;
}) {
  const purchaseTiming = variantTiming(variant);

  return (
    <article
      className={`${styles.variant} ${
        recommended ? styles.variantRecommended : ""
      }`}
    >
      <div className={styles.variantHeader}>
        {recommended ? (
          <span className={styles.recommendedBadge}>
            Nejvýhodnější doložená varianta
          </span>
        ) : null}
        <h3>{variant.title}</h3>
        <p
          className={
            variant.complete ? styles.coverageComplete : styles.coveragePartial
          }
        >
          Pokryto {variant.coveredItemCount} z {variant.totalItemCount} položek
          {!variant.complete && variant.totalItemCount > 0
            ? " · Varianta nepokrývá celý seznam."
            : ""}
        </p>
      </div>

      {variant.complete && variant.totalKc != null ? (
        <dl className={styles.variantTotals}>
          <div>
            <dt>Celkem</dt>
            <dd>{formatKc(variant.totalKc)}</dd>
          </div>
          {variant.savingsKc != null && variant.savingsKc > 0 ? (
            <div>
              <dt>Doložená úspora</dt>
              <dd>{formatKc(variant.savingsKc)}</dd>
            </div>
          ) : null}
        </dl>
      ) : variant.documentedSubtotalKc != null ? (
        <p className={styles.partialPrice}>
          Doložená část: <strong>{formatKc(variant.documentedSubtotalKc)}</strong>.
          Celkovou cenu ani úsporu nelze spočítat.
        </p>
      ) : null}

      {variant.storeNames.length > 0 ? (
        <p className={styles.storeLine}>
          <strong>Obchody:</strong> {variant.storeNames.join(" + ")}
        </p>
      ) : null}

      {purchaseTiming ? (
        <p className={styles.timingLine}>
          <strong>Termín:</strong> {purchaseTiming}
        </p>
      ) : null}

      {variant.unavailableReason ? (
        <p className={styles.unavailable}>{variant.unavailableReason}</p>
      ) : null}

      {variant.items.length > 0 ? (
        <details className={styles.details}>
          <summary>Zobrazit podrobnosti</summary>
          <ul>
            {variant.items.map((item) => (
              <li key={item.listKey}>
                <div>
                  <strong>{item.label}</strong>
                  <span>
                    {item.quantity}× {formatKc(item.unitPriceKc)} ·{" "}
                    {item.storeName}
                  </span>
                </div>
                <div>
                  <strong>{formatKc(item.totalPriceKc)}</strong>
                  {item.validFrom || item.validTo ? (
                    <span>
                      {item.validFrom && item.validTo
                        ? `Platí ${formatDateCs(item.validFrom)}–${formatDateCs(
                            item.validTo,
                          )}`
                        : item.validTo
                          ? `Platí do ${formatDateCs(item.validTo)}`
                          : `Platí od ${formatDateCs(item.validFrom)}`}
                    </span>
                  ) : null}
                </div>
              </li>
            ))}
          </ul>
        </details>
      ) : null}

      {variant.complete ? (
        <div className={styles.variantAction}>
          <button type="button" disabled>
            Vybrat tuto variantu
          </button>
          <span>Připravujeme</span>
        </div>
      ) : null}
    </article>
  );
}

function variantTiming(variant: ShoppingPlanVariant): string | null {
  if (variant.items.length === 0) return null;
  if (variant.id === "today" || variant.id === "split") return "Dnes";
  const starts = variant.items
    .map((item) => item.validFrom)
    .filter((value): value is string => value != null)
    .sort();
  return starts[0] ? `od ${formatDateCs(starts[0])}` : null;
}
