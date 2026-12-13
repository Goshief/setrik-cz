"use client";

import { useCallback, useEffect, useState } from "react";
import { useAuthOptional } from "@/components/AuthProvider";
import { createBrowserSupabaseClient } from "@/lib/supabase/browser";
import { isSupabaseConfigured } from "@/lib/supabaseClient";
import {
  getWatchlistIds,
  setWatchlistIds,
  WATCHLIST_STORAGE_KEY,
} from "@/lib/watchlistStorage";
import { dispatchBeansRefresh } from "@/lib/beansEvents";
import { awardBeansForWatchlist } from "@/lib/beansRpc";

function savedOffer(userId: string, key: string) {
  return {
    id: `${userId}:${key}`,
    user_id: userId,
    tracked_entity: { offer_id: key },
    baseline_offer_id: key,
    label: key,
  };
}

/** Sledované produkty se synchronizují s watchlist_items přihlášeného uživatele. */
export function useWatchlist(enabled = true) {
  const auth = useAuthOptional();
  const [ids, setIds] = useState<string[]>([]);

  const session = auth?.session ?? null;
  const authLoading = auth?.loading ?? false;

  useEffect(() => {
    if (!enabled) return;
    if (authLoading) {
      setIds(getWatchlistIds());
      return;
    }

    if (!isSupabaseConfigured() || !session?.user) {
      setIds(getWatchlistIds());
      const onStorage = (e: StorageEvent) => {
        if (e.key === WATCHLIST_STORAGE_KEY || e.key === null) {
          setIds(getWatchlistIds());
        }
      };
      window.addEventListener("storage", onStorage);
      return () => window.removeEventListener("storage", onStorage);
    }

    let cancelled = false;

    (async () => {
      try {
        const supabase = createBrowserSupabaseClient();
        const { data, error } = await supabase
          .from("watchlist_items")
          .select("baseline_offer_id, tracked_entity")
          .eq("muted", false);

        if (error) throw error;

        const remote = (data ?? []).map((r) => {
          const entity = r.tracked_entity;
          return r.baseline_offer_id || entity?.offer_id || entity?.offerId || entity?.id;
        }).filter((key): key is string => typeof key === "string" && key.length > 0);
        const local = getWatchlistIds();
        const merged = [...new Set([...remote, ...local])];

        const uid = session.user.id;
        for (const key of merged) {
          if (!remote.includes(key)) {
            await supabase.from("watchlist_items").insert(savedOffer(uid, key));
          }
        }

        setWatchlistIds(merged);
        if (!cancelled) setIds(merged);
      } catch {
        if (!cancelled) setIds(getWatchlistIds());
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [enabled, session?.user?.id, authLoading]);

  const toggle = useCallback(
    (id: string) => {
      if (isSupabaseConfigured() && session?.user) {
        try {
          const supabase = createBrowserSupabaseClient();
          const uid = session.user.id;
          setIds((prev) => {
            const willRemove = prev.includes(id);
            void (async () => {
              try {
                if (willRemove) {
                  await supabase
                    .from("watchlist_items")
                    .delete()
                    .eq("baseline_offer_id", id)
                    .eq("user_id", uid);
                } else {
                  const { error: insErr } = await supabase
                    .from("watchlist_items")
                    .insert(savedOffer(uid, id));
                  if (!insErr) {
                    await awardBeansForWatchlist();
                    dispatchBeansRefresh();
                  }
                }
              } catch {
                /* ignoruj — UI už má optimisticky přepnuto */
              }
            })();
            const next = willRemove
              ? prev.filter((x) => x !== id)
              : [...prev, id];
            setWatchlistIds(next);
            return next;
          });
          return;
        } catch {
          /* fallback */
        }
      }

      setIds((prev) => {
        const next = prev.includes(id)
          ? prev.filter((x) => x !== id)
          : [...prev, id];
        setWatchlistIds(next);
        return next;
      });
    },
    [session?.user],
  );

  const has = useCallback(
    (id: string) => ids.includes(id),
    [ids],
  );

  return { ids, count: ids.length, toggle, has };
}
