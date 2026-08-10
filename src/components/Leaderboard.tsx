"use client";

import { useCallback, useEffect, useState } from "react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Coffee, Crown, Flame, Medal, Trophy } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { createBrowserSupabaseClient } from "@/lib/supabase/browser";
import { isSupabaseConfigured } from "@/lib/supabaseClient";
import { cn } from "@/lib/utils";

export interface LeaderboardEntry {
  user_id: string;
  total_beans: number;
  current_streak: number;
  longest_streak: number;
  display_name: string | null;
  avatar_url: string | null;
}

export type LeaderboardError = {
  code: string | null;
  message: string;
  details: string | null;
  hint: string | null;
};

export function leaderboardErrorDetails(error: unknown): LeaderboardError {
  const value =
    error && typeof error === "object"
      ? (error as Record<string, unknown>)
      : {};
  return {
    code: typeof value.code === "string" ? value.code : null,
    message:
      typeof value.message === "string"
        ? value.message
        : error instanceof Error
          ? error.message
          : "Žebříček se nepodařilo načíst.",
    details: typeof value.details === "string" ? value.details : null,
    hint: typeof value.hint === "string" ? value.hint : null,
  };
}

export function Leaderboard() {
  const [entries, setEntries] = useState<LeaderboardEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<LeaderboardError | null>(null);
  const [requestId, setRequestId] = useState(0);
  const { session } = useAuth();

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);

    if (!isSupabaseConfigured()) {
      setEntries([]);
      setError({
        code: "SUPABASE_NOT_CONFIGURED",
        message: "Žebříček teď není dostupný.",
        details: null,
        hint: null,
      });
      setLoading(false);
      return;
    }

    try {
      const supabase = createBrowserSupabaseClient();
      const { data: beansData, error: beansError } = await supabase
        .from("user_beans")
        .select("user_id, total_beans, current_streak, longest_streak")
        .order("total_beans", { ascending: false })
        .limit(10);

      if (beansError) throw beansError;

      if (!beansData || beansData.length === 0) {
        setEntries([]);
        return;
      }

      const userIds = beansData.map((bean) => bean.user_id);
      const { data: profilesData, error: profilesError } = await supabase
        .from("profiles")
        .select("id, display_name, avatar_url")
        .in("id", userIds);

      if (profilesError) {
        console.warn(
          "[Leaderboard] profiles unavailable",
          leaderboardErrorDetails(profilesError),
        );
      }

      const profiles = new Map(
        profilesData?.map((profile) => [profile.id, profile]) ?? [],
      );
      setEntries(
        beansData.map((bean) => ({
          ...bean,
          display_name: profiles.get(bean.user_id)?.display_name ?? null,
          avatar_url: profiles.get(bean.user_id)?.avatar_url ?? null,
        })),
      );
    } catch (caught) {
      const nextError = leaderboardErrorDetails(caught);
      console.error("[Leaderboard] load failed", nextError);
      setEntries([]);
      setError(nextError);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load, requestId]);

  return (
    <LeaderboardContent
      entries={entries}
      loading={loading}
      error={error}
      currentUserId={session?.user?.id ?? null}
      onRetry={() => setRequestId((value) => value + 1)}
    />
  );
}

export function LeaderboardContent({
  entries,
  loading,
  error,
  currentUserId,
  onRetry,
}: {
  entries: LeaderboardEntry[];
  loading: boolean;
  error: LeaderboardError | null;
  currentUserId: string | null;
  onRetry: () => void;
}) {
  return (
    <Card className="border-slate-200 shadow-none">
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base font-semibold">
          <Trophy className="h-5 w-5 text-emerald-700" aria-hidden="true" />
          Žebříček aktivity
        </CardTitle>
      </CardHeader>
      <CardContent>
        {loading ? (
          <div className="space-y-3" aria-label="Načítání žebříčku">
            {[0, 1, 2].map((key) => (
              <div
                key={key}
                className="h-11 animate-pulse rounded-lg bg-slate-100"
              />
            ))}
          </div>
        ) : error ? (
          <div className="grid justify-items-start gap-3" role="alert">
            <p className="m-0 text-sm text-slate-600">
              Žebříček se nepodařilo načíst. Zkus to prosím znovu.
            </p>
            <button
              type="button"
              onClick={onRetry}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-slate-800"
            >
              Zkusit znovu
            </button>
          </div>
        ) : entries.length === 0 ? (
          <p className="m-0 py-3 text-sm text-slate-600">
            Žebříček je zatím prázdný.
          </p>
        ) : (
          <ol className="m-0 grid list-none gap-2 p-0">
            {entries.map((entry, index) => {
              const current = currentUserId === entry.user_id;
              return (
                <li
                  key={entry.user_id}
                  className={cn(
                    "flex min-w-0 items-center gap-3 rounded-lg p-3",
                    current
                      ? "border border-emerald-300 bg-emerald-50"
                      : "bg-slate-50",
                  )}
                >
                  <span className="flex w-6 justify-center" aria-label={`${index + 1}. místo`}>
                    {rankIcon(index)}
                  </span>
                  <Avatar className="h-9 w-9">
                    <AvatarImage
                      src={entry.avatar_url ?? undefined}
                      alt=""
                    />
                    <AvatarFallback>
                      {initials(entry.display_name)}
                    </AvatarFallback>
                  </Avatar>
                  <span className="min-w-0 flex-1 truncate text-sm font-medium">
                    {entry.display_name ?? "Anonymní uživatel"}
                    {current ? " (ty)" : ""}
                  </span>
                  <span
                    className="flex items-center gap-1 text-sm font-semibold"
                    title="Celkem zrnek"
                  >
                    <Coffee className="h-4 w-4" aria-hidden="true" />
                    {entry.total_beans}
                  </span>
                  <span
                    className="flex items-center gap-1 text-sm"
                    title="Aktuální série"
                  >
                    <Flame className="h-4 w-4" aria-hidden="true" />
                    {entry.current_streak}
                  </span>
                </li>
              );
            })}
          </ol>
        )}
      </CardContent>
    </Card>
  );
}

function rankIcon(index: number) {
  if (index === 0) return <Crown className="h-5 w-5 text-amber-500" aria-hidden="true" />;
  if (index === 1) return <Medal className="h-5 w-5 text-slate-400" aria-hidden="true" />;
  if (index === 2) return <Medal className="h-5 w-5 text-amber-700" aria-hidden="true" />;
  return index + 1;
}

function initials(name: string | null): string {
  if (!name) return "?";
  return name
    .split(" ")
    .map((part) => part[0])
    .join("")
    .toLocaleUpperCase("cs-CZ")
    .slice(0, 2);
}
