"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { createBrowserSupabaseClient } from "@/lib/supabase/browser";
import { useAuthOptional } from "@/components/AuthProvider";
import styles from "./page.module.css";

type Props = { supabaseConfigured: boolean };

function isFetchNetworkError(error: unknown): boolean {
  const message =
    error instanceof Error
      ? error.message
      : typeof error === "object" && error !== null && "message" in error
        ? String(error.message)
        : String(error);

  return /failed to fetch|fetch failed|network request failed/i.test(message);
}

async function signInThroughServer(email: string, password: string) {
  const response = await fetch("/api/auth/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    credentials: "same-origin",
    cache: "no-store",
    body: JSON.stringify({ email, password }),
  });
  const body = (await response.json().catch(() => null)) as {
    error?: string;
  } | null;

  if (!response.ok) {
    throw new Error(body?.error || "Přihlášení se nepodařilo.");
  }
}

export function PrihlaseniClient({ supabaseConfigured }: Props) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  const registering = searchParams.get("registrace") === "1";
  const recovering = searchParams.get("obnova") === "1";
  const urlError = searchParams.get("error");
  const urlMessage = searchParams.get("message");
  const requestedNext = searchParams.get("next");
  const nextPath =
    requestedNext?.startsWith("/") && !requestedNext.startsWith("//") && !requestedNext.includes("\\")
      ? requestedNext
      : "/hledani";
  const auth = useAuthOptional();
  const authLoading = auth?.loading ?? true;
  const authUser = auth?.user ?? null;

  useEffect(() => {
    if (authLoading || !authUser?.email_confirmed_at || urlError || recovering) return;
    router.replace(nextPath);
  }, [authLoading, authUser, nextPath, recovering, router, urlError]);

  if (!supabaseConfigured) {
    return (
      <div className={styles.pageWide}>
        <h1 className={styles.title}>Přihlášení</h1>
        <div className={styles.setupBox} role="status">
          <p className={styles.setupLead}>
            <strong>Supabase zatím není připojené.</strong> Bez proměnných v{" "}
            <code className={styles.codeInline}>.env.local</code> nejde použít
            přihlášení ani synchronizaci seznamu s účtem.
          </p>
          <ol className={styles.setupSteps}>
            <li>
              Otevři projekt v{" "}
              <a
                href="https://supabase.com/dashboard"
                target="_blank"
                rel="noopener noreferrer"
                className={styles.setupLink}
              >
                Supabase Dashboard
              </a>
              .
            </li>
            <li>
              <strong>Project Settings → API</strong> — zkopíruj{" "}
              <em>Project URL</em> a <em>anon public</em> klíč (JWT).
            </li>
            <li>
              V kořeni projektu vytvoř soubor{" "}
              <code className={styles.codeInline}>.env.local</code> (vzor:{" "}
              <code className={styles.codeInline}>.env.example</code>).
            </li>
            <li>
              Podrobnosti: soubor <code className={styles.codeInline}>docs/AUTH_SETUP.md</code>{" "}
              v projektu.
            </li>
          </ol>
          <pre className={styles.envExample}>{`# .env.local (v kořeni složky setrik)
NEXT_PUBLIC_SUPABASE_URL=https://xxxx.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...`}</pre>
          <p className={styles.setupHint}>
            Po uložení souboru <strong>ukonči a znovu spusť</strong>{" "}
            <code className={styles.codeInline}>npm run dev</code> — Next.js načte
            proměnné jen při startu.
          </p>
        </div>
        <div className={styles.setupNav}>
          <Link className={styles.setupNavBtn} href="/hledani">
            Přehled (ukázková data)
          </Link>
          <Link className={styles.setupNavLink} href="/">
            ← Úvodní stránka (tabulka)
          </Link>
        </div>
      </div>
    );
  }

  async function handleSignIn(e: React.FormEvent) {
    e.preventDefault();
    setMessage(null);
    setPending(true);
    try {
      const normalizedEmail = email.trim();
      const supabase = createBrowserSupabaseClient();
      const { error } = await supabase.auth.signInWithPassword({
        email: normalizedEmail,
        password,
      });
      if (error) {
        if (!isFetchNetworkError(error)) {
          setMessage(error.message);
          return;
        }
        await signInThroughServer(normalizedEmail, password);
      }
      router.push(nextPath);
      router.refresh();
    } catch (err) {
      if (isFetchNetworkError(err)) {
        try {
          await signInThroughServer(email.trim(), password);
          router.push(nextPath);
          router.refresh();
          return;
        } catch (fallbackError) {
          setMessage(
            fallbackError instanceof Error ? fallbackError.message : "Chyba",
          );
        }
      } else {
        setMessage(err instanceof Error ? err.message : "Chyba");
      }
    } finally {
      setPending(false);
    }
  }

  async function handleSignUp() {
    setMessage(null);
    setPending(true);
    try {
      const supabase = createBrowserSupabaseClient();
      const { error } = await supabase.auth.signUp({
        email: email.trim(),
        password,
        options: {
          emailRedirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(nextPath)}`,
        },
      });
      if (error) {
        setMessage(error.message);
        return;
      }
      setMessage(
        "Účet vytvořen. Zkontroluj e-mail a potvrď ho odkazem.",
      );
    } catch (err) {
      setMessage(err instanceof Error ? err.message : "Chyba");
    } finally {
      setPending(false);
    }
  }

  async function handlePasswordReset() {
    if (!email.trim()) {
      setMessage("Vyplň e-mail.");
      return;
    }
    setPending(true);
    try {
      const supabase = createBrowserSupabaseClient();
      const callback = new URL("/auth/callback", window.location.origin);
      callback.searchParams.set("next", "/prihlaseni?obnova=1");
      const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), { redirectTo: callback.href });
      setMessage(error ? error.message : "Pokud účet existuje, e-mailem dorazí odkaz pro obnovu hesla.");
    } catch {
      setMessage("Odkaz se nepodařilo odeslat.");
    } finally {
      setPending(false);
    }
  }

  if (recovering) {
    return (
      <div className={styles.page}>
        <h1 className={styles.title}>Nové heslo</h1>
        <form className={styles.form} onSubmit={async (event) => {
          event.preventDefault();
          setPending(true);
          try {
            const { error } = await createBrowserSupabaseClient().auth.updateUser({ password });
            if (error) setMessage(error.message);
            else { router.replace("/"); router.refresh(); }
          } catch {
            setMessage("Heslo se nepodařilo uložit.");
          } finally {
            setPending(false);
          }
        }}>
          <label className={styles.label}>Nové heslo
            <input className={styles.input} type="password" autoComplete="new-password" minLength={6} required
              value={password} onChange={(event) => setPassword(event.target.value)} />
          </label>
          {message && <p role="status">{message}</p>}
          <button className={styles.primary} type="submit" disabled={pending || !authUser}>Uložit nové heslo</button>
        </form>
      </div>
    );
  }

  const authErrorHint =
    urlError === "forbidden"
      ? "Tento účet je přihlášený, ale nemá oprávnění k administraci."
      : urlError === "auth"
        ? urlMessage
          ? urlMessage
          : "Nepodařilo se dokončit přihlášení (OAuth nebo odkaz z e-mailu). Zkontroluj Redirect URLs v Supabase (viz docs/AUTH_SETUP.md)."
        : urlError === "config"
          ? "Chybí konfigurace Supabase na serveru."
          : null;

  return (
    <div className={styles.page}>
      <h1 className={styles.title}>{registering ? "Vytvořit účet" : "Přihlášení"}</h1>
      <p className={styles.lead}>
        Stejný účet slouží ke synchronizaci nákupního seznamu a sledovaných produktů
        mezi zařízeními.
      </p>

      {authErrorHint ? (
        <p className={styles.warn} role="alert">
          {authErrorHint}
        </p>
      ) : null}

      <form className={styles.form} onSubmit={registering ? (event) => { event.preventDefault(); void handleSignUp(); } : handleSignIn}>
        <label className={styles.label}>
          E-mail
          <input
            type="email"
            autoComplete="email"
            required
            className={styles.input}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </label>
        <label className={styles.label}>
          Heslo
          <input
            type="password"
            autoComplete={registering ? "new-password" : "current-password"}
            required
            minLength={6}
            className={styles.input}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </label>
        {message ? <p className={styles.msg}>{message}</p> : null}
        <div className={styles.actions}>
          <button type="submit" className={styles.primary} disabled={pending}>
            {registering ? "Vytvořit účet" : "Přihlásit se"}
          </button>
          <Link className={styles.secondary} href={`/prihlaseni?${registering ? "" : "registrace=1&"}next=${encodeURIComponent(nextPath)}`}>
            {registering ? "Mám účet" : "Vytvořit účet"}
          </Link>
        </div>
      </form>

      {!registering && (
        <p className={styles.footer}>
          <button type="button" disabled={pending} onClick={() => void handlePasswordReset()}>Zapomněli jste heslo?</button>
        </p>
      )}
    </div>
  );
}
