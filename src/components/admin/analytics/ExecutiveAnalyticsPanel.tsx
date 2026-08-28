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
  const query = searchParams.toString();
  const [data, setData] = useState<AdminAnalyticsOverview | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    setFailed(false);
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
        setData(body.data);
      })
      .catch((error: unknown) => {
        if (error instanceof DOMException && error.name === "AbortError") return;
        setFailed(true);
      });
    return () => controller.abort();
  }, [query]);

  if (failed) {
    return <p className={styles.error} role="alert">Produktové analytics se nepodařilo načíst.</p>;
  }
  if (!data) {
    return <p className={styles.hint} aria-live="polite">Načítám produktové analytics…</p>;
  }
  return <AnalyticsOverviewView data={data} />;
}
