"use client";

import { useEffect, useRef, useState } from "react";
import { dispatchBeansRefresh } from "@/lib/beansEvents";

export function useCatalogWatchlist(enabled: boolean) {
  const [ids, setIds] = useState<string[]>([]);
  const [ready, setReady] = useState(false);
  const [pending, setPending] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const saving = useRef(false);
  const deferredReward = useRef(new Set<string>());

  useEffect(() => {
    if (!enabled) return;
    const controller = new AbortController();
    void fetch("/api/watchlist", { cache: "no-store", signal: controller.signal })
      .then(async (response) => {
        const data = await response.json();
        if (!response.ok) throw new Error(data.error);
        setIds(data.ids);
        setReady(true);
      })
      .catch((error: unknown) => {
        if (!controller.signal.aborted) {
          setMessage(error instanceof Error ? error.message : "Sledované nabídky se nepodařilo načíst.");
        }
      });
    return () => controller.abort();
  }, [enabled]);

  async function toggle(id: string) {
    if (!ready || saving.current) return;
    saving.current = true;
    setPending(id);
    setMessage(null);
    const watch = !ids.includes(id) || deferredReward.current.has(id);
    try {
      const response = await fetch("/api/watchlist", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, watch }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error);
      setIds((previous) => result.saved ? [...new Set([...previous, id])] : previous.filter((item) => item !== id));
      if (result.rewardPending) deferredReward.current.add(id);
      else deferredReward.current.delete(id);
      dispatchBeansRefresh();
      setMessage(result.rewardPending ? "Nabídka se uložila. Zrnko se nepodařilo připsat, zkus tlačítko znovu."
        : result.awarded ? "+1 zrnko za sledování."
        : result.saved ? "Nabídka je ve sledovaných." : "Sledování je zrušené.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Sledování se nepodařilo uložit.");
    } finally {
      saving.current = false;
      setPending(null);
    }
  }

  return { ready, pending, message, has: (id: string) => ids.includes(id), toggle };
}
