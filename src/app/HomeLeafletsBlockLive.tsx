"use client";

import { useEffect, useState } from "react";
import {
  ACTIVE_LEAFLET_HOME_LIMIT,
  ACTIVE_LEAFLETS_API_PATH,
  isActiveLeaflet,
  selectRenderableHomeLeaflets,
  type ActiveLeaflet,
} from "@/lib/activeLeaflet";
import { HomeLeafletsBlock } from "./HomeCenitoBlocks";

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

export function HomeLeafletsBlockLive() {
  const [status, setStatus] = useState<FetchStatus>("pending");
  const [leaflets, setLeaflets] = useState<ActiveLeaflet[]>([]);
  const [unavailable, setUnavailable] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    let cancelled = false;

    async function loadLeaflets() {
      try {
        const response = await fetch(
          `${ACTIVE_LEAFLETS_API_PATH}?limit=${ACTIVE_LEAFLET_HOME_LIMIT}`,
          { signal: controller.signal },
        );
        const payload: unknown = await response.json().catch(() => null);
        if (cancelled) return;
        if (!isLeafletsPayload(payload)) {
          throw new Error(
            response.ok ? "leaflets_invalid_payload" : `leaflets_http_${response.status}`,
          );
        }
        setLeaflets(selectRenderableHomeLeaflets(payload.leaflets, ACTIVE_LEAFLET_HOME_LIMIT));
        setUnavailable(payload.unavailable);
        setStatus("ok");
      } catch (error) {
        if (cancelled || controller.signal.aborted) return;
        void error;
        setStatus("error");
        setUnavailable(true);
      }
    }

    void loadLeaflets();
    return () => {
      cancelled = true;
      controller.abort();
    };
  }, []);

  const state =
    status === "pending"
      ? "loading"
      : status === "error" || unavailable
        ? "unavailable"
        : leaflets.length === 0
          ? "empty"
          : "live";

  return <HomeLeafletsBlock leaflets={leaflets} state={state} />;
}
