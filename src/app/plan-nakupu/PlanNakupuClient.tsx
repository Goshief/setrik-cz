"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import {
  readLocationPreferences,
  writeLocationPreferences,
  type LocationPreferencesValue,
} from "@/components/LocationPreferences";
import { useShoppingList } from "@/hooks/useShoppingList";
import { formatDateCs, type OfferRow } from "@/lib/offerDisplay";
import {
  computeShoppingPlan,
  type ShoppingPlanVariant,
  type ShoppingStoreLimitVariant,
} from "@/lib/shoppingPlan";
import {
  hasConfiguredLocation,
  selectStoreBranchesForPreferences,
  type StoreBranchRow,
  type StoreBranchSelection,
} from "@/lib/storeBranches";
import { createBrowserSupabaseClient } from "@/lib/supabase/browser";
import { trackEvent } from "@/lib/analytics/client";
import styles from "./plan-nakupu.module.css";

type Props = { offers: OfferRow[] };
type BranchFilterState = StoreBranchSelection & {
  key: string;
  status: "ready" | "error";
};

const money = new Intl.NumberFormat("cs-CZ", {
  minimumFractionDigits: 0,
  maximumFractionDigits: 2,
});

function formatKc(value: number) {
  return `${money.format(value)} Kč`;
}

function itemWord(count: number) {
  if (count === 1) return "položka";
  if (count >= 2 && count <= 4) return "položky";
  return "položek";
}

function storeLimitRecommendationText(
  variant: ShoppingStoreLimitVariant | undefined,
) {
  if (!variant || variant.totalKc == null) {
    return "Z dostupných dat zatím nelze doporučit variantu, která pokryje celý seznam.";
  }
  const distance =
    variant.distanceKm != null
      ? ` Součet přímých vzdáleností k nejbližším pobočkám je ${variant.distanceKm} km.`
      : "";
  return `Nejlevnější úplná povolená varianta vychází na ${formatKc(variant.totalKc)} v ${variant.stopCount} ${variant.stopCount === 1 ? "obchodě" : "obchodech"}.${distance}`;
}

function recommendationText(variant: ShoppingPlanVariant | undefined) {
  if (!variant || variant.totalKc == null) {
    return "Z dostupných dat zatím nelze doporučit variantu, která pokryje celý seznam.";
  }
  const stores = variant.storeNames.length
    ? ` v ${variant.storeNames.join(" + ")}`
    : "";
  return `Podle doložených cen vychází nejlépe „${variant.title}“ za ${formatKc(variant.totalKc)}${stores}. Varianta pokrývá celý seznam.`;
}

function locationKey(location: LocationPreferencesValue | null): string {
  if (!location) return "unset";
  return [
    location.city.trim(),
    location.postcode.replace(/\D/g, ""),
    location.latitude ?? "",
    location.longitude ?? "",
    location.radiusKm,
  ].join("|");
}

export function PlanNakupuClient({ offers }: Props) {
  const { entries } = useShoppingList();
  const [location, setLocation] = useState<LocationPreferencesValue | null>(null);
  const [branchFilter, setBranchFilter] = useState<BranchFilterState | null>(null);

  useEffect(() => {
    const refresh = () => setLocation(readLocationPreferences());
    refresh();
    window.addEventListener("storage", refresh);
    window.addEventListener("setrik-location-changed", refresh);
    return () => {
      window.removeEventListener("storage", refresh);
      window.removeEventListener("setrik-location-changed", refresh);
    };
  }, []);

  const currentLocationKey = locationKey(location);

  useEffect(() => {
    if (!location || !hasConfiguredLocation(location)) return;
    let cancelled = false;
    const requestedKey = locationKey(location);

    void (async () => {
      try {
        const supabase = createBrowserSupabaseClient();
        const { data, error } = await supabase
          .from("store_branches")
          .select(
            "id,retailer_id,branch_name,address_line,city,postal_code,latitude,longitude,is_active",
          )
          .eq("is_active", true);
        if (error) throw error;
        if (cancelled) return;

        const selection = selectStoreBranchesForPreferences(
          (data ?? []) as StoreBranchRow[],
          location,
        );
        setBranchFilter({
          ...selection,
          key: requestedKey,
          status: "ready",
        });
      } catch (error) {
        console.error("[plan-nakupu] store branches load failed", error);
        if (!cancelled) {
          setBranchFilter({
            key: requestedKey,
            status: "error",
            mode: "unset",
            allowedStoreIds: undefined,
            branchCount: 0,
            storeDistancesKm: undefined,
          });
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [
    location?.city,
    location?.postcode,
    location?.latitude,
    location?.longitude,
    location?.radiusKm,
  ]);

  const activeBranchFilter =
    branchFilter?.key === currentLocationKey ? branchFilter : null;
  const plan = useMemo(
    () =>
      computeShoppingPlan(entries, offers, undefined, {
        maxStores: location?.maxStores ?? 2,
        allowedStoreIds:
          activeBranchFilter?.status === "ready"
            ? activeBranchFilter.allowedStoreIds
            : undefined,
        storeDistancesKm:
          activeBranchFilter?.status === "ready"
            ? activeBranchFilter.storeDistancesKm
            : undefined,
      }),
    [
      entries,
      offers,
      location?.maxStores,
      activeBranchFilter?.status,
      activeBranchFilter?.allowedStoreIds,
      activeBranchFilter?.storeDistancesKm,
    ],
  );
  const recommended = plan.variants.find(
    (variant) => variant.id === plan.recommendedVariantId,
  );
  const recommendedStoreLimit = plan.storeLimitVariants.find(
    (variant) => variant.maxStores === plan.recommendedStoreLimit,
  );

  useEffect(() => {
    if (entries.length === 0 || plan.variants.length === 0) return;
    try {
      const signature = `${entries.map((item) => item.listKey).join(",")}|${plan.recommendedVariantId}|${location?.maxStores ?? ""}`;
      const createdKey = "setrik_plan_created";
      const sigKey = "setrik_plan_sig";
      const payload = {
        item_count: entries.length,
        variant_count: plan.variants.length,
        recommended_variant: plan.recommendedVariantId ?? null,
      };
      if (sessionStorage.getItem(createdKey) !== "1") {
        sessionStorage.setItem(createdKey, "1");
        sessionStorage.setItem(sigKey, signature);
        trackEvent("shopping_plan_created", payload);
        return;
      }
      if (sessionStorage.getItem(sigKey) === signature) return;
      sessionStorage.setItem(sigKey, signature);
      trackEvent("shopping_plan_updated", payload);
    } catch {
      /* ignore */
    }
  }, [entries, plan.variants.length, plan.recommendedVariantId, location?.maxStores]);

  const selectStoreLimit = (maxStores: 1 | 2 | 3) => {
    const current = location ?? readLocationPreferences();
    setLocation(writeLocationPreferences({ ...current, maxStores }));
  };

  const branchStatus =
    activeBranchFilter?.status === "ready"
      ? activeBranchFilter.mode === "radius"
        ? `V okruhu nalezeno ${activeBranchFilter.branchCount} ověřených poboček (${activeBranchFilter.allowedStoreIds?.length ?? 0} řetězce).`
        : `V zadané oblasti nalezeno ${activeBranchFilter.branchCount} ověřených poboček (${activeBranchFilter.allowedStoreIds?.length ?? 0} řetězce).`
      : activeBranchFilter?.status === "error"
        ? "Pobočky se nepodařilo načíst; geografický filtr proto není použit."
        : location && hasConfiguredLocation(location)
          ? "Načítám ověřené pobočky pro zvolenou oblast…"
          : "Poloha není nastavená; plán porovnává všechny dostupné řetězce.";

  return (
    <>
      <header className={styles.hero}>
        <p className={styles.eyebrow}>Plán nákupu</p>
        <h1>Jak chceš nakoupit?</h1>
        <p className={styles.intro}>
          Porovnali jsme tvůj seznam a našli nejlepší způsoby, jak ho nakoupit.
        </p>
        {location ? (
          <p className={styles.intro}>
            Nastavení plánu: okruh {location.radiusKm} km · maximálně{" "}
            {location.maxStores}{" "}
            {location.maxStores === 1 ? "obchod" : "obchody"}.
          </p>
        ) : null}
        <p className={styles.intro} aria-live="polite">
          {branchStatus}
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
        <section
          className={styles.emptyState}
          aria-labelledby="empty-title"
        >
          <h2 id="empty-title">Nákupní seznam je prázdný</h2>
          <p>
            Přidej položky a potom se sem vrať. Šetřík zobrazí Košík podle
            počtu obchodů a porovná cenu, pokrytí, zastávky i dostupnou
            vzdálenost.
          </p>
          <Link href="/muj-nakupni-seznam">Upravit nákupní seznam</Link>
        </section>
      ) : (
        <>
          <section aria-labelledby="store-limits-title">
            <div className={styles.sectionHeading}>
              <div>
                <p className={styles.sectionKicker}>Cena × počet zastávek</p>
                <h2 id="store-limits-title">Košík podle počtu obchodů</h2>
              </div>
              <p>
                Nejdřív maximalizujeme pokrytí seznamu, potom minimalizujeme
                cenu. Při shodě vyhraje méně zastávek a kratší vzdálenost.
              </p>
            </div>
            <div className={styles.variantGrid}>
              {plan.storeLimitVariants.map((variant) => (
                <StoreLimitCard
                  key={variant.maxStores}
                  variant={variant}
                  recommended={
                    variant.maxStores === plan.recommendedStoreLimit
                  }
                  selected={variant.maxStores === (location?.maxStores ?? 2)}
                  onSelect={selectStoreLimit}
                />
              ))}
            </div>
          </section>
          <section aria-labelledby="variants-title" className={styles.timingSection}>
            <div className={styles.sectionHeading}>
              <div>
                <p className={styles.sectionKicker}>Dostupné možnosti</p>
                <h2 id="variants-title">Porovnání variant</h2>
              </div>
              <p>Cenu a úsporu uvádíme jen pro kompletně pokrytý seznam.</p>
            </div>
            <div className={styles.variantGrid}>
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
              <h2 id="esterka-title">
                Rozhodnutí podle vypočtených variant
              </h2>
            </div>
            <p>
              {recommendedStoreLimit
                ? storeLimitRecommendationText(recommendedStoreLimit)
                : recommendationText(recommended)}
            </p>
            <small>
              Doporučení vychází z aktuálně dostupných nabídek a nemusí
              zahrnovat všechny prodejny nebo podmínky akcí.
            </small>
          </section>
          <div className={styles.actions}>
            <Link href="/muj-nakupni-seznam">Upravit nákupní seznam</Link>
            <Link href="/poloha">Změnit polohu a limity</Link>
          </div>
        </>
      )}

      <p className={styles.disclaimer}>
        Při poloze zařízení plán filtruje aktivní ověřené pobočky ve zvoleném
        kilometrovém okruhu. Při ručním zadání města nebo PSČ používá ověřené
        pobočky v této oblasti; přesný kilometrový okruh vyžaduje polohu
        zařízení.
      </p>
    </>
  );
}

function StoreLimitCard({
  variant,
  recommended,
  selected,
  onSelect,
}: {
  variant: ShoppingStoreLimitVariant;
  recommended: boolean;
  selected: boolean;
  onSelect: (maxStores: 1 | 2 | 3) => void;
}) {
  const title =
    variant.maxStores === 1
      ? "Maximálně 1 obchod"
      : `Maximálně ${variant.maxStores} obchody`;
  return (
    <article
      className={`${styles.variant} ${recommended ? styles.variantRecommended : ""}`}
    >
      <div className={styles.variantHeader}>
        {recommended ? (
          <span className={styles.recommendedBadge}>Doporučeno Šetříkem</span>
        ) : null}
        {!variant.withinPreference ? (
          <span className={styles.limitBadge}>Nad vaším limitem</span>
        ) : null}
        <h3>{title}</h3>
        <p
          className={
            variant.complete
              ? styles.coverageComplete
              : styles.coveragePartial
          }
        >
          Pokryto {variant.coveredItemCount} z {variant.totalItemCount} položek
        </p>
      </div>
      {variant.totalKc != null ? (
        <dl className={styles.variantTotals}>
          <div>
            <dt>Celkem</dt>
            <dd>{formatKc(variant.totalKc)}</dd>
          </div>
          <div>
            <dt>Skutečné zastávky</dt>
            <dd>{variant.stopCount}</dd>
          </div>
          {variant.distanceKm != null ? (
            <div>
              <dt>Součet přímých vzdáleností</dt>
              <dd>{variant.distanceKm} km</dd>
            </div>
          ) : null}
        </dl>
      ) : variant.documentedSubtotalKc != null ? (
        <p className={styles.partialPrice}>
          Doložená část:{" "}
          <strong>{formatKc(variant.documentedSubtotalKc)}</strong>
        </p>
      ) : null}
      {variant.storeNames.length ? (
        <p className={styles.storeLine}>
          <strong>Obchody:</strong> {variant.storeNames.join(" + ")}
        </p>
      ) : null}
      <p className={styles.explanation}>{variant.explanation}</p>
      <div className={styles.variantAction}>
        <button
          type="button"
          aria-pressed={selected}
          onClick={() => onSelect(variant.maxStores)}
        >
          {selected
            ? "Aktuální limit"
            : variant.withinPreference
              ? "Použít tuto variantu"
              : "Povolit a přepočítat"}
        </button>
        <span>{selected ? "Vybráno" : "Změnit limit"}</span>
      </div>
    </article>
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
      className={`${styles.variant} ${recommended ? styles.variantRecommended : ""}`}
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
            variant.complete
              ? styles.coverageComplete
              : styles.coveragePartial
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
          Doložená část:{" "}
          <strong>{formatKc(variant.documentedSubtotalKc)}</strong>. Celkovou
          cenu ani úsporu nelze spočítat.
        </p>
      ) : null}
      {variant.storeNames.length ? (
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
      {variant.items.length ? (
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
                        ? `Platí ${formatDateCs(item.validFrom)}–${formatDateCs(item.validTo)}`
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
  if (!variant.items.length) return null;
  if (variant.id === "today" || variant.id === "split") return "Dnes";
  const starts = variant.items
    .map((item) => item.validFrom)
    .filter((value): value is string => value != null)
    .sort();
  return starts[0] ? `od ${formatDateCs(starts[0])}` : null;
}
