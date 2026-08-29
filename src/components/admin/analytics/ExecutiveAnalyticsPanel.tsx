"use client";

import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import type { AdminAnalyticsOverview } from "@/lib/admin/analytics/overview";
import { AnalyticsOverviewView } from "./AnalyticsViews";
import styles from "@/components/admin/ui/adminUi.module.css";

type ResponseBody = {
  ok: boolean;
  data?: AdminAnalyticsOverview;
};

export function ExecutiveAnalyticsPanel() {
  const searchParams = useSearchParams();
  const query = searchParams?.toString() ?? "";
  const [result, setResult] = useState<{
    query: string;
    data: AdminAnalyticsOverview | null;
    failed: boolean;
  }>({ query: "", data: null, failed: false });

  useEffect(() => {
    const controller = new AbortController();
    void fetch(`/api/admin/analytics/overview${query ? `?${query}` : ""}`, {
      credentials: "same-origin",
      cache: "no-store",
      signal: controller.signal,
    })
      .then(async (response) => {
        if (!response.ok) throw new Error("overview request failed");
        return response.json() as Promise<ResponseBody>;
      })
      .then((body) => {
        if (!body.ok || !body.data) throw new Error("invalid overview response");
        setResult({ query, data: body.data, failed: false });
      })
      .catch((error: unknown) => {
        if (error instanceof DOMException && error.name === "AbortError") return;
        setResult({ query, data: null, failed: true });
      });
    return () => controller.abort();
  }, [query]);

  if (result.query === query && result.failed) {
    return <p className={styles.error} role="alert">Produktové analytics se nepodařilo načíst.</p>;
  }
  if (result.query !== query || !result.data) {
    return <p className={styles.hint} aria-live="polite">Načítám produktové analytics…</p>;
  }
  return <AnalyticsOverviewView data={result.data} />;
}
