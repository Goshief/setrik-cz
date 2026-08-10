"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import type { Session, User } from "@supabase/supabase-js";
import { createBrowserSupabaseClient } from "@/lib/supabase/browser";
import { isSupabaseConfigured } from "@/lib/supabaseClient";

type AuthState = {
  session: Session | null;
  user: User | null;
  loading: boolean;
  signOut: () => Promise<void>;
};

const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const supabaseConfigured = isSupabaseConfigured();
  const [session, setSession] = useState<Session | null>(null);
  // Držíme stabilní první render (SSR i klient) => žádný hydration mismatch v AuthNav.
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!supabaseConfigured) {
      queueMicrotask(() => setLoading(false));
      return;
    }

    let supabase: ReturnType<typeof createBrowserSupabaseClient>;
    try {
      supabase = createBrowserSupabaseClient();
    } catch {
      queueMicrotask(() => setLoading(false));
      return;
    }

    let cancelled = false;
    let authRevision = 0;

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      authRevision += 1;
      if (cancelled) return;
      setSession(nextSession);
      setLoading(false);
    });

    const initialAuthRevision = authRevision;
    void (async () => {
      try {
        const { data } = await Promise.race([
          supabase.auth.getSession(),
          new Promise<never>((_, reject) =>
            setTimeout(() => reject(new Error("getSession timeout")), 8000),
          ),
        ]);
        if (!cancelled && authRevision === initialAuthRevision) {
          setSession(data.session ?? null);
        }
      } catch {
        if (!cancelled && authRevision === initialAuthRevision) {
          setSession(null);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
      subscription.unsubscribe();
    };
  }, [supabaseConfigured]);

  const signOut = useCallback(async () => {
    if (!isSupabaseConfigured()) return;
    try {
      const supabase = createBrowserSupabaseClient();
      await supabase.auth.signOut();
    } catch {
      /* ignore */
    }
    setSession(null);
  }, []);

  const value = useMemo(
    () => ({ session, user: session?.user ?? null, loading, signOut }),
    [session, loading, signOut],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthState {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth musí být uvnitř AuthProvider");
  }
  return ctx;
}

/** Bezpečná varianta mimo provider (např. testy). */
export function useAuthOptional(): AuthState | null {
  return useContext(AuthContext);
}
