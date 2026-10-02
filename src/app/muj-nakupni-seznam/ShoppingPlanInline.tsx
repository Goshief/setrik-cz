"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useShoppingList } from "@/hooks/useShoppingList";
import type { OfferRow } from "@/lib/offerDisplay";
import { PlanNakupuClient } from "@/app/plan-nakupu/PlanNakupuClient";

export function ShoppingPlanInline() {
  const { entries } = useShoppingList();
  const [offers, setOffers] = useState<OfferRow[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const requestInFlight = useRef(false);
  const planLoaded = useRef(false);
  const autoLoadAttempted = useRef(false);

  const loadPlan = useCallback(async () => {
    if (requestInFlight.current || planLoaded.current) return;
    requestInFlight.current = true;
    setLoading(true);
    setError(null);
    try {
      const response = await fetch("/api/plan-nakupu/offers", {
        cache: "no-store",
        headers: { Accept: "application/json" },
      });
      const payload = (await response.json()) as { offers?: OfferRow[] };
      if (!response.ok) throw new Error("plan_offers_unavailable");
      setOffers(Array.isArray(payload.offers) ? payload.offers : []);
      planLoaded.current = true;
    } catch {
      setError("Plán se teď nepodařilo načíst. Zkuste to prosím znovu.");
    } finally {
      requestInFlight.current = false;
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (entries.length === 0 || autoLoadAttempted.current) return;
    if (window.location.hash === "#plan-nakupu") {
      autoLoadAttempted.current = true;
      void loadPlan();
    }
  }, [entries.length, loadPlan]);

  return (
    <section
      id="plan-nakupu"
      className="w-full scroll-mt-28"
      aria-labelledby="shopping-plan-inline-title"
    >
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <p className="text-sm font-semibold uppercase tracking-wide text-emerald-700">
          Optimalizace nákupu
        </p>
        <h2 id="shopping-plan-inline-title" className="mt-1 text-2xl font-bold text-slate-950">
          Nejlevnější plán pro váš seznam
        </h2>
        <p className="mt-2 max-w-3xl text-sm text-slate-600">
          Šetřík porovná položky v tomto seznamu a spočítá nejlevnější úplnou variantu pro jeden nebo dva obchody. Výpočet se načte až po kliknutí, aby běžné otevření seznamu zbytečně nezatěžovalo databázi.
        </p>

        {entries.length === 0 ? (
          <p className="mt-4 rounded-xl bg-slate-50 p-4 text-sm text-slate-700">
            Nejdřív přidejte do seznamu alespoň jednu položku.
          </p>
        ) : offers == null ? (
          <div className="mt-4">
            <button
              type="button"
              onClick={() => void loadPlan()}
              disabled={loading}
              className="rounded-xl bg-emerald-700 px-5 py-3 font-semibold text-white disabled:cursor-wait disabled:opacity-60"
            >
              {loading ? "Počítám nejlevnější plán…" : "Spočítat nejlevnější plán"}
            </button>
            {error ? <p className="mt-3 text-sm font-medium text-red-700" role="alert">{error}</p> : null}
          </div>
        ) : (
          <div className="mt-6 border-t border-slate-200 pt-6">
            <PlanNakupuClient offers={offers} />
          </div>
        )}
      </div>
    </section>
  );
}
