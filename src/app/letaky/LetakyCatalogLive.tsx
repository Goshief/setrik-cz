"use client";

import { useEffect, useState } from "react";
import {
  ACTIVE_LEAFLET_READ_LIMIT,
  ACTIVE_LEAFLETS_API_PATH,
  isActiveLeaflet,
  selectRenderableHomeLeaflets,
  type ActiveLeaflet,
} from "@/lib/activeLeaflet";
import {
  LetakyCatalogGrid,
  LetakyEmptyState,
  LetakyErrorState,
  LetakyLoadingState,
} from "./LetakyPageStates";
import styles from "./page.module.css";

type FetchStatus = "pending" | "ok" | "error";

function isLeafletsPayload(
  value: unknown,
): value is { leaflets: ActiveLeaflet[]; unavailable: boolean } {
  if (typeof value !== "object" || value == null) return false;
  const record = value as Record<string, unknown>;
  return (
    typeof record.unavailable === "boolean" &&
    Array.isArray(record.leaflets) &&
    record.leaflets.every(isActiveLeaflet)
  );
}

export function LetakyCatalogLive({
  initialLeaflets,
}: {
  initialLeaflets: ActiveLeaflet[];
}) {
  const [status, setStatus] = useState<FetchStatus>("pending");
  const [leaflets, setLeaflets] = useState(() =>
    selectRenderableHomeLeaflets(initialLeaflets, ACTIVE_LEAFLET_READ_LIMIT),
  );
  const [unavailable, setUnavailable] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    let cancelled = false;

    async function loadLive() {
      try {
        const response = await fetch(ACTIVE_LEAFLETS_API_PATH, {
          signal: controller.signal,
        });
        const payload: unknown = await response.json().catch(() => null);
        if (cancelled) return;
        if (!isLeafletsPayload(payload)) {
          throw new Error("letaky_invalid_payload");
        }
        setLeaflets(
          selectRenderableHomeLeaflets(payload.leaflets, ACTIVE_LEAFLET_READ_LIMIT),
        );
        setUnavailable(payload.unavailable);
        setStatus("ok");
      } catch (error) {
        if (cancelled || controller.signal.aborted) return;
        void error;
        setStatus("error");
        setUnavailable(true);
      }
    }

    void loadLive();
    return () => {
      cancelled = true;
      controller.abort();
    };
  }, []);

  if (status === "pending" && leaflets.length === 0) {
    return <LetakyLoadingState />;
  }
  if (status === "error" || unavailable) {
    if (leaflets.length === 0) return <LetakyErrorState />;
  }
  if (status === "ok" && leaflets.length === 0) {
    return (
      <div className={styles.page}>
        <header className={styles.hero}>
          <p className={styles.eyebrow}>Aktuální letáky</p>
          <h1>Všechny letáky</h1>
          <p>Celé letákové dokumenty, oddělené od produktových nabídek.</p>
        </header>
        <LetakyEmptyState />
      </div>
    );
  }

  return (
    <div className={styles.page}>
      <header className={styles.hero}>
        <p className={styles.eyebrow}>Aktuální letáky</p>
        <h1>Všechny letáky</h1>
        <p>Celé letákové dokumenty, oddělené od produktových nabídek.</p>
      </header>
      <LetakyCatalogGrid leaflets={leaflets} />
      <p className={styles.notice}>
        Platnost se bere z leaflet_documents. Nový dokument se objeví bez nového nasazení webu.
      </p>
    </div>
  );
}
