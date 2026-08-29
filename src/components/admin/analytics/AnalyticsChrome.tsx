"use client";

import { useCallback, useMemo } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { AdminDateRange, AdminEmptyState, AdminErrorState } from "@/components/admin/ui/AdminFeedback";
import type { AnalyticsDataStatus } from "@/lib/admin/analytics/shared";
import type { AnalyticsPreset } from "@/lib/analytics/dateRange";
import styles from "@/components/admin/ui/adminUi.module.css";

export function useAnalyticsQuery() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const query = searchParams.toString();

  const setParams = useCallback(
    (patch: Record<string, string | null | undefined>) => {
      const next = new URLSearchParams(searchParams.toString());
      for (const [key, value] of Object.entries(patch)) {
        if (value == null || value === "") next.delete(key);
        else next.set(key, value);
      }
      const qs = next.toString();
      router.replace(qs ? `${pathname}?${qs}` : pathname);
    },
    [pathname, router, searchParams],
  );

  return { searchParams, query, setParams };
}

export function AnalyticsRangeToolbar({ extra }: { extra?: React.ReactNode }) {
  const { searchParams, setParams } = useAnalyticsQuery();
  const preset = (searchParams.get("preset") ?? "last_7") as AnalyticsPreset;
  const from = searchParams.get("from") ?? "";
  const to = searchParams.get("to") ?? "";

  const presets: { id: AnalyticsPreset; label: string }[] = useMemo(
    () => [
      { id: "today", label: "Dnes" },
      { id: "yesterday", label: "Včera" },
      { id: "last_7", label: "7 dní" },
      { id: "last_30", label: "30 dní" },
      { id: "custom", label: "Vlastní" },
    ],
    [],
  );

  return (
    <div className={styles.toolbar}>
      {presets.map((item) => (
        <button
          key={item.id}
          type="button"
          className={styles.pageBtn}
          aria-pressed={preset === item.id}
          onClick={() => setParams({ preset: item.id, page: null })}
        >
          {item.label}
        </button>
      ))}
      {preset === "custom" ? (
        <AdminDateRange
          from={from}
          to={to}
          onChange={(next) => setParams({ preset: "custom", from: next.from, to: next.to, page: null })}
        />
      ) : null}
      {extra}
    </div>
  );
}

export function AnalyticsStatus({
  status,
  error,
  emptyTitle = "Zatím žádná data",
  emptyMessage = "V tomto období ještě nejsou žádné produktové události. Prázdný stav není chyba aplikace.",
}: {
  status: AnalyticsDataStatus;
  error?: string | null;
  emptyTitle?: string;
  emptyMessage?: string;
}) {
  if (status === "not_configured") {
    return (
      <AdminEmptyState
        title="Analytics not configured"
        message="Tabulky analytics_events / analytics_sessions ještě nejsou v této databázi. Aplikujte sql/041_product_analytics.sql. Žádné fiktivní metriky se nezobrazují."
      />
    );
  }
  if (status === "error") {
    return <AdminErrorState message={error || "Dotaz na analytics selhal."} />;
  }
  if (status === "empty") {
    return <AdminEmptyState title={emptyTitle} message={emptyMessage} />;
  }
  return null;
}

export function formatMetric(value: number | null, kind: "number" | "percent" | "ratio" = "number"): string {
  if (value == null || Number.isNaN(value)) return "—";
  if (kind === "percent") return `${(value * 100).toLocaleString("cs-CZ", { maximumFractionDigits: 1 })} %`;
  if (kind === "ratio") return value.toLocaleString("cs-CZ", { maximumFractionDigits: 2 });
  return value.toLocaleString("cs-CZ");
}

export function formatChange(change: number | null): string {
  if (change == null) return "bez srovnání";
  const pct = `${change >= 0 ? "+" : ""}${(change * 100).toLocaleString("cs-CZ", { maximumFractionDigits: 1 })} %`;
  return `vs předchozí období ${pct}`;
}

export function metricKind(id: string): "number" | "percent" | "ratio" {
  if (id.includes("rate") || id.includes("conversion") || id.includes("to_")) return "percent";
  if (id.includes("pages_per")) return "ratio";
  return "number";
}
