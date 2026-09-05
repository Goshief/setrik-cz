"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  ACTIVE_LEAFLET_READ_LIMIT,
  ACTIVE_LEAFLETS_API_PATH,
  isActiveLeaflet,
  selectRenderableHomeLeaflets,
  type ActiveLeaflet,
} from "@/lib/activeLeaflet";
import { todayYmdInPrague } from "@/lib/pragueDate";
import { LetakyCatalogView } from "./LetakyCatalogView";
import {
  letakyCatalogPath,
  normalizeCatalogRetailerId,
} from "./letakyCatalogFilter";
import { LetakyErrorState, LetakyLoadingState } from "./LetakyPageStates";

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
  const router = useRouter();
  const searchParams = useSearchParams();
  const selectedRetailer = normalizeCatalogRetailerId(searchParams.get("retailer"));
  const [status, setStatus] = useState<FetchStatus>("pending");
  const [leaflets, setLeaflets] = useState(() =>
    selectRenderableHomeLeaflets(initialLeaflets, ACTIVE_LEAFLET_READ_LIMIT),
  );
  const [unavailable, setUnavailable] = useState(false);
  const [todayYmd] = useState(() => todayYmdInPrague());

  const onSelectRetailer = useCallback(
    (retailerId: string | null) => {
      router.replace(letakyCatalogPath(retailerId), { scroll: false });
    },
    [router],
  );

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
  if ((status === "error" || unavailable) && leaflets.length === 0) {
    return <LetakyErrorState />;
  }

  return (
    <LetakyCatalogView
      leaflets={leaflets}
      selectedRetailer={selectedRetailer}
      onSelectRetailer={onSelectRetailer}
      todayYmd={todayYmd}
    />
  );
}
