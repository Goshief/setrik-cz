"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useAuthOptional } from "@/components/AuthProvider";
import { createBrowserSupabaseClient } from "@/lib/supabase/browser";
import { isSupabaseConfigured } from "@/lib/supabaseClient";
import { BEANS_REFRESH_EVENT } from "@/lib/beansEvents";
import {
  applyDailyVisitAndBonus,
  loadBeansGameState,
  saveBeansGameState,
  streakBonusMultiplier,
} from "@/lib/beansGameStorage";

export type UserBeansSnapshot = {
  totalBeans: number;
  currentStreak: number;
  longestStreak: number;
  /** YYYY-MM-DD (UTC) nebo null */
  lastDailyBonusYmd: string | null;
  /** YYYY-MM-DD (UTC) nebo null — pro úkol „sledované“ */
  lastWatchlistBeanYmd: string | null;
};

function todayUtcYmd(): string {
  return new Date().toISOString().slice(0, 10);
}

/**
 * Zrnka: u nepřihlášených / bez Supabase → localStorage (`beansGameStorage`).
 * Po přihlášení → `beans_on_page_visit` + řádek `user_beans`.
 */
export function useBeans() {
  const auth = useAuthOptional();
  const session = auth?.session ?? null;
  const authLoading = auth?.loading ?? false;

  const [snapshot, setSnapshot] = useState<UserBeansSnapshot | null>(null);
  const [hydrated, setHydrated] = useState(false);
  const [loading, setLoading] = useState(true);
  const [mode, setMode] = useState<"local" | "remote">("local");

  const loadRemote = useCallback(async () => {
    if (!isSupabaseConfigured() || !session?.user) return;
    setLoading(true);
    try {
      const supabase = createBrowserSupabaseClient();
      const { data: rpcJson, error: rpcErr } = await supabase.rpc(
        "beans_on_page_visit",
      );
      if (rpcErr) {
        console.warn("[beans] beans_on_page_visit:", rpcErr.message);
      }

      const { data, error } = await supabase
        .from("user_beans")
        .select(
          "total_beans, current_streak, longest_streak, last_daily_bonus_ymd, last_watchlist_bean_ymd",
        )
        .eq("user_id", session.user.id)
        .maybeSingle();

      if (error) throw error;

      if (data) {
        setSnapshot({
          totalBeans: data.total_beans ?? 0,
          currentStreak: data.current_streak ?? 0,
          longestStreak: data.longest_streak ?? 0,
          lastDailyBonusYmd: data.last_daily_bonus_ymd ?? null,
          lastWatchlistBeanYmd: data.last_watchlist_bean_ymd ?? null,
        });
        setMode("remote");
      } else if (
        rpcJson &&
        typeof rpcJson === "object" &&
        "ok" in rpcJson &&
        (rpcJson as { ok?: boolean }).ok
      ) {
        const j = rpcJson as {
          total_beans?: number;
          current_streak?: number;
          longest_streak?: number;
        };
        setSnapshot({
          totalBeans: j.total_beans ?? 0,
          currentStreak: j.current_streak ?? 0,
          longestStreak: j.longest_streak ?? j.current_streak ?? 0,
          lastDailyBonusYmd: null,
          lastWatchlistBeanYmd: null,
        });
        setMode("remote");
      }
    } catch (e) {
      console.warn("[beans] remote load failed, falling back to local", e);
      const raw = loadBeansGameState();
      const next = applyDailyVisitAndBonus(raw);
      saveBeansGameState(next);
      setSnapshot({
        totalBeans: next.beans,
        currentStreak: next.streak,
        longestStreak: next.streak,
        lastDailyBonusYmd: next.lastDailyBonusYmd,
        lastWatchlistBeanYmd: next.taskLastClaimYmd["save_product"] ?? null,
      });
      setMode("local");
    } finally {
      setLoading(false);
      setHydrated(true);
    }
  }, [session?.user?.id]);

  useEffect(() => {
    if (authLoading) return;

    if (!isSupabaseConfigured() || !session?.user) {
      const raw = loadBeansGameState();
      const next = applyDailyVisitAndBonus(raw);
      saveBeansGameState(next);
      setSnapshot({
        totalBeans: next.beans,
        currentStreak: next.streak,
        longestStreak: next.streak,
        lastDailyBonusYmd: next.lastDailyBonusYmd,
        lastWatchlistBeanYmd: next.taskLastClaimYmd["save_product"] ?? null,
      });
      setMode("local");
      setLoading(false);
      setHydrated(true);
      return;
    }

    void loadRemote();
  }, [authLoading, session?.user?.id, loadRemote]);

  const reloadLocalSnapshot = useCallback(() => {
    const raw = loadBeansGameState();
    setSnapshot({
      totalBeans: raw.beans,
      currentStreak: raw.streak,
      longestStreak: raw.streak,
      lastDailyBonusYmd: raw.lastDailyBonusYmd,
      lastWatchlistBeanYmd: raw.taskLastClaimYmd["save_product"] ?? null,
    });
    setMode("local");
  }, []);

  useEffect(() => {
    const onRefresh = () => {
      if (!isSupabaseConfigured() || !session?.user) {
        reloadLocalSnapshot();
      } else {
        void loadRemote();
      }
    };
    window.addEventListener(BEANS_REFRESH_EVENT, onRefresh);
    return () => window.removeEventListener(BEANS_REFRESH_EVENT, onRefresh);
  }, [loadRemote, session?.user?.id, reloadLocalSnapshot]);

  const todayYmd = useMemo(() => todayUtcYmd(), []);

  const streakMult = snapshot
    ? streakBonusMultiplier(snapshot.currentStreak)
    : 1;

  const dailyLoginDone =
    hydrated &&
    snapshot != null &&
    snapshot.lastDailyBonusYmd === todayYmd;

  const saveProductDoneToday =
    hydrated &&
    snapshot != null &&
    snapshot.lastWatchlistBeanYmd === todayYmd;

  return {
    snapshot,
    beans: snapshot?.totalBeans ?? 0,
    streak: snapshot?.currentStreak ?? 0,
    longestStreak: snapshot?.longestStreak ?? 0,
    streakMult,
    hydrated,
    loading,
    mode,
    dailyLoginDone,
    saveProductDoneToday,
    todayYmd,
    refetch: loadRemote,
  };
}
