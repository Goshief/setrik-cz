"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { createBrowserSupabaseClient } from "@/lib/supabase/browser";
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
  const [acceptedTerms, setAcceptedTerms] = useState(false);

  const urlError = searchParams.get("error");
  const urlMessage = searchParams.get("message");
  const requestedNext = searchParams.get("next");
  const nextPath =
    requestedNext?.startsWith("/") && !requestedNext.startsWith("//")
      ? requestedNext
      : "/hledani";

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
    if (!acceptedTerms) {
      setMessage("Před registrací potvrďte seznámení s podmínkami užívání.");
      return;
    }
    setPending(true);
    try {
      const supabase = createBrowserSupabaseClient();
      const { error } = await supabase.auth.signUp({
        email: email.trim(),
        password,
        options: {
          emailRedirectTo: `${window.location.origin}/auth/callback`,
        },
      });
      if (error) {
        setMessage(error.message);
        return;
      }
      setMessage(
        "Účet vytvořen. Pokud máš zapnuté potvrzení e-mailem, zkontroluj schránku.",
      );
    } catch (err) {
      setMessage("Registraci se nepodařilo dokončit. Zkuste to prosím později.");
    } finally {
      setPending(false);
    }
  }

  const authErrorHint =
    urlError === "auth"
      ? urlMessage
        ? urlMessage
        : "Nepodařilo se dokončit přihlášení (OAuth nebo odkaz z e-mailu). Zkontroluj Redirect URLs v Supabase (viz docs/AUTH_SETUP.md)."
      : urlError === "config"
        ? "Chybí konfigurace Supabase na serveru."
        : null;

  return (
    <div className={styles.page}>
      <h1 className={styles.title}>Přihlášení</h1>
      <p className={styles.lead}>
        Stejný účet slouží ke synchronizaci nákupního seznamu a sledovaných produktů
        mezi zařízeními.
      </p>

      {authErrorHint ? (
        <p className={styles.warn} role="alert">
          {authErrorHint}
        </p>
      ) : null}

      <form className={styles.form} onSubmit={handleSignIn}>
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
            autoComplete="current-password"
            required
            minLength={6}
            className={styles.input}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </label>
        <label className={styles.label}>
          <input type="checkbox" checked={acceptedTerms} onChange={(event) => setAcceptedTerms(event.target.checked)} />{" "}
          Před registrací jsem se seznámil/a s <Link href="/podminky">Podmínkami užívání</Link> a <Link href="/soukromi">Zásadami ochrany osobních údajů</Link>.
        </label>
        {message ? <p className={styles.msg} role="alert">{message}</p> : null}
        <div className={styles.actions}>
          <button type="submit" className={styles.primary} disabled={pending}>
            Přihlásit
          </button>
          <button
            type="button"
            className={styles.secondary}
            disabled={pending || !acceptedTerms}
            onClick={handleSignUp}
          >
            Registrovat
          </button>
        </div>
      </form>

      <p className={styles.footer}>
        <Link href="/hledani">Přehled</Link>
        <span aria-hidden="true"> · </span>
        <Link href="/">Úvodní stránka</Link>
      </p>
    </div>
  );
}
